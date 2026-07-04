"""
MedFlow · Service NFC Windows (ctypes + winscard.dll)
Aucune dépendance native a compiler — appelle directement l'API Windows.

Installation (seulement Flask, déjà fait) :
    pip install flask flask-cors

Usage :
    python kiosk_service_windows.py
    -> http://localhost:5000

Endpoints :
    GET  /health  -> {"ok": true, "nfc": true/false, "readers": [...]}
    POST /write   -> {"url": "https://..."} -> {"ok": true} ou {"ok": false, "error": "..."}
"""

import ctypes, ctypes.wintypes, time, threading, logging, os, webbrowser
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

# Flask sert index.html depuis le même dossier que ce script
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
app = Flask(__name__, static_folder=BASE_DIR, static_url_path='')
CORS(app)
logging.basicConfig(level=logging.INFO, format='%(asctime)s  %(message)s')

@app.route('/')
def index():
    return send_from_directory(BASE_DIR, 'index.html')

# ── WinSCard (PC/SC natif Windows) ───────────────────────────────────────────

_wsc = ctypes.WinDLL('winscard.dll')

SCARD_S_SUCCESS    = 0x00000000
SCARD_SCOPE_USER   = 0
SCARD_SHARE_SHARED = 2
SCARD_PROTOCOL_T0  = 1
SCARD_PROTOCOL_T1  = 2
SCARD_PROTOCOL_Tx  = SCARD_PROTOCOL_T0 | SCARD_PROTOCOL_T1
SCARD_LEAVE_CARD   = 0

# Codes "pas de carte" connus
_NO_CARD_CODES = {0x8010000C, 0x80100069, 0x80100068, 0x80100066, 0x8010006B}

# SCARDCONTEXT / SCARDHANDLE : size_t pour etre 32/64-bit safe
_CTX  = ctypes.c_size_t
_CARD = ctypes.c_size_t

class _SCARD_IO_REQUEST(ctypes.Structure):
    _fields_ = [("dwProtocol", ctypes.c_uint32), ("cbPciLength", ctypes.c_uint32)]

_PCI_T0 = _SCARD_IO_REQUEST(SCARD_PROTOCOL_T0, ctypes.sizeof(_SCARD_IO_REQUEST))
_PCI_T1 = _SCARD_IO_REQUEST(SCARD_PROTOCOL_T1, ctypes.sizeof(_SCARD_IO_REQUEST))


def _establish():
    ctx = _CTX()
    rv = _wsc.SCardEstablishContext(SCARD_SCOPE_USER, None, None, ctypes.byref(ctx))
    if rv: raise Exception(f"SCardEstablishContext: 0x{rv & 0xFFFFFFFF:08X}")
    return ctx

def _release(ctx):
    _wsc.SCardReleaseContext(ctx)

def _list_readers(ctx):
    n = ctypes.wintypes.DWORD(0)
    _wsc.SCardListReadersA(ctx, None, None, ctypes.byref(n))
    if not n.value: return []
    buf = ctypes.create_string_buffer(n.value)
    rv  = _wsc.SCardListReadersA(ctx, None, buf, ctypes.byref(n))
    if rv: return []
    return [r.decode('latin-1') for r in buf.raw[:n.value].split(b'\x00') if r]

def _connect(ctx, reader):
    card  = _CARD()
    proto = ctypes.wintypes.DWORD()
    rv = _wsc.SCardConnectA(ctx, reader.encode(), SCARD_SHARE_SHARED, SCARD_PROTOCOL_Tx,
                             ctypes.byref(card), ctypes.byref(proto))
    if rv:
        raise _CardAbsentError(rv) if (rv & 0xFFFFFFFF) in _NO_CARD_CODES else Exception(f"SCardConnect: 0x{rv & 0xFFFFFFFF:08X}")
    return card, proto

def _transmit(card, proto, apdu):
    pci  = _PCI_T1 if proto.value == SCARD_PROTOCOL_T1 else _PCI_T0
    sbuf = (ctypes.c_ubyte * len(apdu))(*apdu)
    rbuf = (ctypes.c_ubyte * 258)()
    rlen = ctypes.wintypes.DWORD(258)
    rv   = _wsc.SCardTransmit(card, ctypes.byref(pci), sbuf, len(apdu), None, rbuf, ctypes.byref(rlen))
    if rv: raise Exception(f"SCardTransmit: 0x{rv & 0xFFFFFFFF:08X}")
    return list(rbuf[:rlen.value])

def _disconnect(card):
    _wsc.SCardDisconnect(card, SCARD_LEAVE_CARD)

class _CardAbsentError(Exception):
    pass


# ── NDEF ─────────────────────────────────────────────────────────────────────

def _build_ndef_tlv(url):
    """Construit les octets NDEF TLV pour un enregistrement URI (NTAG215)."""
    if url.startswith('https://'):
        prefix, uri = 0x03, url[8:]
    elif url.startswith('http://'):
        prefix, uri = 0x02, url[7:]
    else:
        prefix, uri = 0x00, url

    payload = bytes([prefix]) + uri.encode('utf-8')
    pl = len(payload)
    record = (bytes([0xD1, 0x01, pl, 0x55]) + payload) if pl < 256 \
             else (bytes([0xC1, 0x01, (pl>>24)&0xFF, (pl>>16)&0xFF, (pl>>8)&0xFF, pl&0xFF, 0x55]) + payload)
    rl = len(record)
    tlv = (bytes([0x03, rl]) + record + b'\xFE') if rl < 255 \
          else (bytes([0x03, 0xFF, (rl>>8)&0xFF, rl&0xFF]) + record + b'\xFE')
    # Padding multiple de 4 (taille d'une page NTAG)
    pad = (4 - len(tlv) % 4) % 4
    return tlv + bytes(pad)

def _write_pages(card, proto, data, start_page=4):
    """Écrit data sur le tag page par page (FF D6 00 <page> 04 <4 bytes>)."""
    for i in range(0, len(data), 4):
        page = start_page + i // 4
        chunk = list(data[i:i+4])
        resp = _transmit(card, proto, [0xFF, 0xD6, 0x00, page, 0x04] + chunk)
        sw1, sw2 = resp[-2], resp[-1]
        if sw1 != 0x90:
            raise Exception(f"Echec ecriture page {page} : {sw1:02X}{sw2:02X}")


# ── NFC WRITE LOGIC ───────────────────────────────────────────────────────────

_lock = threading.Lock()

def _write_url(url, timeout=30):
    ctx = _establish()
    try:
        readers = _list_readers(ctx)
        nfc_rdr = next((r for r in readers if 'ACR' in r or 'ACS' in r), None) or (readers[0] if readers else None)
        if not nfc_rdr:
            return {"ok": False, "error": "Aucun lecteur NFC detecte. Verifiez le branchement USB."}

        logging.info(f"Lecteur : {nfc_rdr}")
        logging.info(f"En attente d'une puce NFC ({timeout}s)...")

        ndef_data = _build_ndef_tlv(url)
        deadline  = time.time() + timeout

        while time.time() < deadline:
            try:
                card, proto = _connect(ctx, nfc_rdr)
                logging.info("Puce detectee !")
                try:
                    _write_pages(card, proto, ndef_data)
                finally:
                    _disconnect(card)
                logging.info(f"Encodage OK : {url}")
                return {"ok": True}
            except _CardAbsentError:
                time.sleep(0.3)
            except Exception as e:
                logging.error(f"Erreur : {e}")
                return {"ok": False, "error": str(e)}

        return {"ok": False, "error": "Aucune puce detectee en 30 secondes. Posez la puce sur le lecteur et reessayez."}
    finally:
        _release(ctx)


# ── FLASK ─────────────────────────────────────────────────────────────────────

@app.route('/health')
def health():
    try:
        ctx = _establish()
        rdrs = _list_readers(ctx)
        _release(ctx)
        nfc_ok = any('ACR' in r or 'ACS' in r for r in rdrs)
        return jsonify({"ok": True, "nfc": nfc_ok, "readers": rdrs})
    except Exception as e:
        return jsonify({"ok": False, "nfc": False, "error": str(e)})

@app.route('/write', methods=['POST'])
def write_nfc():
    body = request.get_json(force=True, silent=True) or {}
    url  = body.get('url', '').strip()
    if not url or not url.startswith('http'):
        return jsonify({"ok": False, "error": "URL invalide"}), 400
    if not _lock.acquire(blocking=False):
        return jsonify({"ok": False, "error": "Encodage deja en cours"}), 409
    try:
        return jsonify(_write_url(url))
    finally:
        _lock.release()


# ── MAIN ──────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    # Vérification au démarrage
    try:
        ctx = _establish()
        rdrs = _list_readers(ctx)
        _release(ctx)
        nfc = [r for r in rdrs if 'ACR' in r or 'ACS' in r]
        logging.info("=" * 55)
        logging.info("  MedFlow NFC Service Windows  |  localhost:5000")
        logging.info(f"  Lecteurs : {rdrs or 'aucun detecte'}")
        logging.info(f"  ACR122U  : {'OK - ' + nfc[0] if nfc else 'NON DETECTE (verifiez USB)'}")
        logging.info("=" * 55)
    except Exception as e:
        logging.error(f"Erreur init PC/SC : {e}")
        logging.info("Service demarre quand meme...")

    app.run(host='0.0.0.0', port=5000, debug=False)
