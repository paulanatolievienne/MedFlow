#!/bin/bash
# MedFlow · Installation borne kiosk sur Raspberry Pi
# Usage : bash install_kiosk.sh

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CURRENT_USER="$(whoami)"

echo ""
echo "=== MedFlow · Installation borne kiosk ==="
echo "Dossier : $SCRIPT_DIR"
echo "Utilisateur : $CURRENT_USER"
echo ""

# ── 1. Service systemd (démarre le service NFC au boot) ───────────────────────
echo "[1/4] Installation du service NFC..."
sudo tee /etc/systemd/system/medflow.service > /dev/null << EOF
[Unit]
Description=MedFlow NFC Service
After=network.target

[Service]
ExecStart=/usr/bin/python3 $SCRIPT_DIR/kiosk_service.py
WorkingDirectory=$SCRIPT_DIR
Restart=always
RestartSec=3
User=$CURRENT_USER

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable medflow
sudo systemctl start medflow
echo "    Service NFC actif."

# ── 2. Autostart Chromium en mode kiosk ───────────────────────────────────────
echo "[2/4] Configuration du démarrage automatique..."
mkdir -p ~/.config/lxsession/LXDE-pi
tee ~/.config/lxsession/LXDE-pi/autostart > /dev/null << 'EOF'
@lxpanel --profile LXDE-pi
@pcmanfm --desktop --profile LXDE-pi
@xset s off
@xset -dpms
@xset s noblank
@chromium-browser --kiosk --noerrdialogs --disable-infobars --no-first-run --disable-session-crashed-bubble --disable-translate --overscroll-history-navigation=0 --touch-events=enabled http://localhost:5000
EOF
echo "    Autostart configuré."

# ── 3. Cacher le curseur (écran tactile) ──────────────────────────────────────
echo "[3/4] Installation de unclutter (masque le curseur)..."
sudo apt install unclutter -y -q
# Ajouter au autostart
echo "@unclutter -idle 0 -root" >> ~/.config/lxsession/LXDE-pi/autostart
echo "    Curseur masqué."

# ── 4. Désactiver la barre des tâches au démarrage ────────────────────────────
echo "[4/4] Masquage de la barre des tâches..."
mkdir -p ~/.config/lxpanel/LXDE-pi
cat ~/.config/lxpanel/LXDE-pi/panels/panel 2>/dev/null | grep -q "autohide" || true
# Force autohide de la taskbar si elle existe
if [ -f ~/.config/lxpanel/LXDE-pi/panels/panel ]; then
    sed -i 's/autohide=0/autohide=1/' ~/.config/lxpanel/LXDE-pi/panels/panel 2>/dev/null || true
fi
echo "    Barre masquée."

echo ""
echo "=== Installation terminée ! ==="
echo ""
echo "Redémarrez le RPi pour activer le mode kiosk :"
echo "    sudo reboot"
echo ""
echo "Pour quitter la borne (accès maintenance) :"
echo "    Brancher un clavier → Alt+F4 ferme Chromium"
echo "    Puis : sudo systemctl stop medflow"
echo ""
