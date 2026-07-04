#!/usr/bin/env python3
"""
kiosk_service.py — Service NFC local pour la borne MedFlow
Pilote l'ACR122U depuis le navigateur via HTTP localhost:5000

Prérequis (Raspberry Pi OS) :
  sudo apt install python3-pip pcscd libpcsclite-dev
  pip3 install flask flask-cors nfcpy ndef

Lancement :
  python3 kiosk_service.py

Chromium reçoit l'URL, fait un POST sur http://localhost:5000/write,
ce service écrit la puce et répond {success: true}.
"""

import threading
import time
import sys

from flask import Flask, request, jsonify
from flask_cors import CORS

# nfcpy + ndef (pip3 install nfcpy ndef)
try:
    import nfc
    import ndef as ndeflib
    NFC_AVAILABLE = True
except ImportError:
    NFC_AVAILABLE = False
    print("[WARN] nfcpy non installé — mode simulation activé")

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})  # Autoriser requêtes depuis le browser local

# ── Timeout d'attente puce (secondes) ──────────────────────────────────────
NFC_TIMEOUT = 30


# ──────────────────────────────────────────────────────────────────────────
#  Écriture NFC (bloquant, dans un thread dédié)
# ──────────────────────────────────────────────────────────────────────────

def _write_url_to_tag(url: str) -> dict:
    """Attend qu'une puce NFC soit présentée, y écrit l'URL NDEF, retourne le résultat."""

    if not NFC_AVAILABLE:
        # Mode simulation : attend 2s et retourne succès (dev sans ACR122U)
        print(f"[SIM] Écriture simulée : {url}")
        time.sleep(2)
        return {"success": True, "mode": "simulation"}

    result = {"success": False, "error": "Timeout — aucune puce détectée"}

    def on_connect(tag):
        try:
            if not tag.ndef:
                result["error"] = "Puce non NDEF ou protégée en écriture"
                return False
            record = ndeflib.UriRecord(url)
            tag.ndef.records = [record]
            result["success"] = True
            result.pop("error", None)
            print(f"[NFC] Puce encodée : {url}")
        except Exception as e:
            result["error"] = str(e)
            print(f"[NFC] Erreur écriture : {e}")
        return False  # Déconnecter après écriture

    try:
        # 'usb' → nfcpy détecte automatiquement l'ACR122U sur USB
        with nfc.ContactlessFrontend('usb') as clf:
            clf.connect(
                rdwr={
                    'on-connect': on_connect,
                    'beep-on-connect': True,
                },
                terminate=lambda: result.get("success") is not False or
                                  time.time() > _write_url_to_tag._deadline
            )
    except nfc.clf.TransportError as e:
        result["error"] = f"ACR122U non trouvé : {e}"
    except Exception as e:
        result["error"] = str(e)

    return result


# ──────────────────────────────────────────────────────────────────────────
#  Routes HTTP
# ──────────────────────────────────────────────────────────────────────────

@app.route('/health', methods=['GET'])
def health():
    """Vérifié par kiosk.html pour savoir si le service est disponible."""
    return jsonify({"ok": True, "nfc": NFC_AVAILABLE})


@app.route('/write', methods=['POST'])
def write_nfc():
    """
    POST /write  { "url": "https://..." }
    Attend la puce (max NFC_TIMEOUT s) et retourne le résultat.
    """
    data = request.get_json(silent=True) or {}
    url  = data.get('url', '').strip()

    if not url:
        return jsonify({"success": False, "error": "URL manquante"}), 400

    print(f"[REQ] Écriture demandée : {url[:80]}…")

    # Stocker la deadline pour la fonction terminate()
    _write_url_to_tag._deadline = time.time() + NFC_TIMEOUT

    # Bloquer ici jusqu'à écriture ou timeout
    result = _write_url_to_tag(url)

    status_code = 200 if result.get("success") else 500
    return jsonify(result), status_code


# ──────────────────────────────────────────────────────────────────────────
#  Point d'entrée
# ──────────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    print("=" * 52)
    print("  MedFlow — Service NFC local")
    print(f"  nfcpy : {'OK' if NFC_AVAILABLE else 'NON INSTALLÉ (simulation)'}")
    print("  Écoute sur http://localhost:5000")
    print("=" * 52)

    # Pas de mode debug en prod — évite le double chargement
    app.run(host='127.0.0.1', port=5000, debug=False, threaded=False)
