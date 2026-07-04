"""
MedFlow · Service NFC Linux / Raspberry Pi (pyscard + PC/SC)

Installation (une seule fois) :
    sudo apt update
    sudo apt install python3-flask python3-flask-cors python3-pyscard -y

Lancement :
    python3 kiosk_service.py
    -> http://localhost:5000  (interface borne + API NFC)

Autostart au démarrage du RPi : voir lancer_borne.sh
"""

import time, threading, logging, os
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
app     = Flask(__name__, static_folder=BASE_DIR, static_url_path='')
CORS(app)
logging.basicConfig(level=logging.INFO, format='%(asctime)s  %(message)s')

# ── Servir l'interface borne ──────────────────────────────────────────────────

@app.route('/')
def index():
    return send_from_directory(BASE_DIR, 'index.html')

# ── Détection pyscard ─────────────────────────────────────────────────────────

try:
    from smartcard.System import readers
    PYSCARD_OK = True
    logging.info("pyscard detecte -> mode ACR122U actif")
except ImportError:
    PYSCARD_OK = False
    logging.warning("pyscard non installe -> sudo apt install python3-pyscard")

_lock = threading.Lock()

# ── HEALTH ────────────────────────────────────────────────────────────────────

@app.route('/health')
def health():
    if not PYSCARD_OK:
        return jsonify({"ok": True, "nfc": False, "mode": "simulation"})
    try:
        rdrs   = readers()
        nfc_ok = any('ACR' in str(r) or 'ACS' in str(r) for r in rdrs)
        return jsonify({"ok": True, "nfc": nfc_ok, "mode": "pyscard",
                        "readers": [str(r) for r in rdrs]})
    except Exception as e:
        return jsonify({"ok": True, "nfc": False, "error": str(e)})

# ── WRITE ─────────────────────────────────────────────────────────────────────

@app.route('/write', methods=['POST'])
def write_nfc():
    body = request.get_json(force=True, silent=True) or {}
    url  = body.get('url', '').strip()
    if not url or not url.startswith('http'):
        return jsonify({"ok": False, "error": "URL invalide"}), 400
    if not PYSCARD_OK:
        logging.info(f"[SIMULATION] {url}")
        time.sleep(0.5)
        return jsonify({"ok": True, "simulated": True})
    if not _lock.acquire(blocking=False):
        return jsonify({"ok": False, "error": "Encodage deja en cours"}), 409
    try:
        return jsonify(_write_url(url, timeout=30))
    finally:
        _lock.release()

# ── NFC CORE ──────────────────────────────────────────────────────────────────

def _write_url(url, timeout=30):
    rdrs     = readers()
    nfc_rdr  = next((r for r in rdrs if 'ACR' in str(r) or 'ACS' in str(r)), None)
    if not nfc_rdr:
        nfc_rdr = rdrs[0] if rdrs else None
    if not nfc_rdr:
        return {"ok": False, "error": "Aucun lecteur NFC detecte. Verifiez le branchement USB."}

    logging.info(f"Lecteur : {nfc_rdr}")
    logging.info(f"En attente d'une puce ({timeout}s)...")

    ndef_data = _build_ndef_tlv(url)
    deadline  = time.time() + timeout

    while time.time() < deadline:
        try:
            conn = nfc_rdr.createConnection()
            conn.connect()
            logging.info("Puce detectee !")
            _write_pages(conn, ndef_data)
            conn.disconnect()
            logging.info(f"Encodage OK : {url}")
            return {"ok": True}
        except Exception as e:
            msg = str(e).lower()
            if any(k in msg for k in ['no card', 'card not', 'no smart', 'sharing', 'not powered']):
                time.sleep(0.3)
            else:
                logging.error(f"Erreur : {e}")
                return {"ok": False, "error": str(e)}

    return {"ok": False, "error": "Aucune puce detectee en 30 secondes. Posez la puce sur le lecteur."}


def _build_ndef_tlv(url):
    if url.startswith('https://'):
        prefix, uri = 0x03, url[8:]
    elif url.startswith('http://'):
        prefix, uri = 0x02, url[7:]
    else:
        prefix, uri = 0x00, url

    payload = bytes([prefix]) + uri.encode('utf-8')
    pl      = len(payload)
    record  = (bytes([0xD1, 0x01, pl, 0x55]) + payload) if pl < 256 \
              else (bytes([0xC1, 0x01, (pl>>24)&0xFF, (pl>>16)&0xFF,
                           (pl>>8)&0xFF, pl&0xFF, 0x55]) + payload)
    rl  = len(record)
    tlv = (bytes([0x03, rl]) + record + b'\xFE') if rl < 255 \
          else (bytes([0x03, 0xFF, (rl>>8)&0xFF, rl&0xFF]) + record + b'\xFE')
    pad = (4 - len(tlv) % 4) % 4
    return tlv + bytes(pad)


def _write_pages(conn, data, start_page=4):
    for i in range(0, len(data), 4):
        page  = start_page + i // 4
        chunk = list(data[i:i+4])
        data_r, sw1, sw2 = conn.transmit([0xFF, 0xD6, 0x00, page, 0x04] + chunk)
        if sw1 != 0x90:
            raise Exception(f"Echec page {page} : {sw1:02X}{sw2:02X}")


# ── MAIN ──────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    try:
        rdrs = readers() if PYSCARD_OK else []
        nfc  = [r for r in rdrs if 'ACR' in str(r) or 'ACS' in str(r)]
        logging.info("=" * 50)
        logging.info("  MedFlow Borne NFC  |  http://localhost:5000")
        logging.info(f"  ACR122U : {'OK — ' + str(nfc[0]) if nfc else 'NON DETECTE'}")
        logging.info("=" * 50)
    except Exception as e:
        logging.warning(f"Init : {e}")

    app.run(host='0.0.0.0', port=5000, debug=False)
