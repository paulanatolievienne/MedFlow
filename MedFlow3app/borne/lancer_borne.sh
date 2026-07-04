#!/bin/bash
# MedFlow · Lancement borne NFC sur Raspberry Pi
# Mettre en autostart : voir README ci-dessous

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=== MedFlow Borne NFC ==="
echo "Lancement du service NFC..."
python3 "$SCRIPT_DIR/kiosk_service.py" &
NFC_PID=$!

sleep 3

echo "Ouverture de la borne dans Chromium..."
chromium-browser --kiosk --noerrdialogs --disable-infobars \
  --no-first-run --check-for-update-interval=31536000 \
  "http://localhost:5000" &

echo "Service NFC PID : $NFC_PID"
echo "Appuyer sur Ctrl+C pour tout arrêter"
wait $NFC_PID
