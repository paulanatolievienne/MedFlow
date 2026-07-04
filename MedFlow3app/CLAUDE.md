# MedFlow · MedFlow3app

## Présentation du projet

**MedFlow** est une solution de **continuité du dossier médical patient basée sur NFC**. Un chatbot IA nommé **Alice** collecte les informations médicales du patient en pré-consultation, génère une fiche structurée, et l'encode sur une puce NFC portée par le patient. N'importe quel soignant, dans n'importe quel hôpital, peut scanner le bracelet pour accéder au dossier complet et l'enrichir. Le tag NFC est un identifiant permanent — l'URL ne change jamais, le dossier s'enrichit à chaque consultation.

**Problème adressé** : lors d'un transfert inter-hôpital, 100 à 150 pages sont imprimées, confiées à un ambulancier, et re-scannées à l'arrivée. Aucune continuité numérique.

Statut : **MVP fonctionnel**. Candidature en cours au programme **Station F × Doctolib** (mai 2026). Pas de backend sécurisé, pas d'authentification réelle. À ne pas utiliser avec de vraies données patient.

---

## Ce dossier : MedFlow3app (version simplifiée — actuelle)

Architecture **3 apps autonomes**, chacune un `index.html` autosuffisant. Créée après `Medflow_Propre` pour simplifier radicalement le MVP de présentation.

```
MedFlow3app/
├── patient/index.html          → App patient : Alice chatbot + fiche + code borne
├── soignant/index.html         → App médecin : fiche NFC + notes vocales IA + PDF + sauvegarde Firebase
├── borne/
│   ├── index.html              → Kiosque RPi (1024×600, responsive) : code → écriture NFC (#ref/)
│   ├── kiosk_service.py        → Service Flask Linux/RPi : ACR122U via pyscard/PC-SC
│   ├── kiosk_service_windows.py→ Service Flask Windows : ACR122U via ctypes/winscard.dll
│   ├── install_kiosk.sh        → Script d'installation borne kiosk sur RPi (systemd + autostart)
│   └── lancer_borne.sh         → Lancement manuel RPi (debug)
├── landing/index.html          → Landing page en anglais (Station F / investisseurs)
└── CLAUDE.md                   → Ce fichier
```

**Raccourci Windows bureau** : `C:\Users\DELL\Desktop\lancer_borne.bat`
Lance `kiosk_service_windows.py` puis Chrome sur `http://localhost:5000`

### Principe de fonctionnement

```
Patient (téléphone)          Borne NFC (RPi)               Médecin (tout device)
─────────────────────        ────────────────────           ─────────────────────
1. Ouvre patient/            3. Tape le code 6 ch.          5. Scanne la puce NFC
2. Parle à Alice (14 étapes) 4. Borne récupère la           6. Ouvre soignant/#nfc/…
   → Fiche générée par IA       fiche (Firebase)               → Fiche affichée
   → Code 6 ch. (Firebase)      → Génère l'URL HTTPS           → Notes vocales IA
                                  → Écrit l'URL NFC              → Export PDF
                                    sur la puce bracelet
```

### Stack technique

| Couche | Techno |
|---|---|
| Frontend | Vanilla JS + HTML5 + CSS3 (aucun framework) |
| Typographie | Inter (Google Fonts CDN) |
| Icônes | Font Awesome 6.4.0 (CDN) |
| IA | Mistral AI API (`mistral-small-latest`) |
| Stockage temporaire | Firebase Realtime Database (REST, sans SDK) |
| NFC Android | Web NFC API (`NDEFReader`) |
| NFC Linux/RPi | pyscard (PC/SC) via service Flask localhost:5000 |
| NFC Windows | ctypes + winscard.dll via service Flask localhost:5000 |
| PDF | jsPDF 2.5.1 + AutoTable 3.5.28 (CDN) — dans soignant/ uniquement |
| Voix | Web Speech API (`SpeechRecognition`) + Mistral pour structuration |

### Design system

| Variable | Valeur | Usage |
|---|---|---|
| `--bg`     | `#EAF7FB` | Fond général |
| `--card`   | `#BFEAF2` | Cards, inputs |
| `--accent` | `#63C9D6` | Couleur d'accent |
| `--dark`   | `#1E7F8C` | Headers, boutons primaires |
| `--text`   | `#20343A` | Texte principal |

Pas d'effet brillant, pas de neon. Bords carrés (`border-radius: 4px`). Pastel, clinique, aéré.

---

## app patient/ — Alice chatbot

**Ouvre directement sur Alice** (pas de login, pas de traducteur).

### Fonctionnement

1. Charge la page → Alice envoie le premier message (appel Mistral avec `[DEBUT]`)
2. Patient répond → l'app envoie à Mistral → Alice répond
3. Quand Alice dit `"Fiche terminée…"` → appel extraction JSON Mistral
4. Fiche rendue en carte → bouton "Obtenir mon code borne"
5. Clic bouton → `PUT Firebase /fiches/{code}.json` → modal avec code 6 chiffres

### Constantes à configurer

```javascript
const MISTRAL_API_KEY = "tGa84drbE90UC17Tr1WmpfTd7RDrScSt";
const FIREBASE_URL    = "https://medflow-98d3e-default-rtdb.europe-west1.firebasedatabase.app";
```

### Points critiques

- La clé API Mistral est hardcodée dans le HTML → **jamais en production**
- `callMistral(maxTokens, temperature)` — température 0.3 pour le chat, 0 pour l'extraction
- Détection fin de conversation : `reply.includes('Fiche terminée')`
- Données stockées dans Firebase avec TTL 30 min (vérifié côté client)

---

## app soignant/ — Vue fiche + notes + PDF

**Ouvre automatiquement la fiche** quand l'URL contient `#nfc/{b64}` (NFC scanné). Sinon, affiche un écran d'accueil avec saisie de code 6 chiffres (fallback).

### Fonctionnement

**Via NFC :**
1. `location.hash` = `#nfc/{b64}` → `decodeNfcData(b64)` → `loadFiche(data)`

**Via code :**
1. Médecin entre le code 6 ch. → `GET Firebase /fiches/{code}.json` → `loadFiche(data, notes)`

**Sauvegarde des notes :**
- Bouton "Sauvegarder" (vert) visible dès qu'on arrive via NFC (`#ref/`) ou code manuel
- `PATCH Firebase /fiches/{code}.json` avec le champ `notes`
- Au prochain scan du même tag, les notes sont rechargées automatiquement
- `currentCode` stocke le code actif pour permettre la sauvegarde

### Layout

- **Mobile** : empilé (fiche en haut, notes en bas)
- **Desktop ≥ 900px** : deux colonnes (fiche à gauche, notes à droite)

### Notes vocales IA

```
Clic "Dicter" → SpeechRecognition (fr-FR, continuous)
→ Clic "Arrêter" → transcript → Mistral structuration (temp 0.15, max 450 tokens)
→ Insère dans le textarea avec horodatage
```

### Erreur micro / navigateur incompatible

Une bannière inline (pas d'`alert`) s'affiche en cas de problème :
```javascript
showVoiceError('La dictée vocale nécessite Chrome ou Edge.')
showVoiceError('Accès microphone refusé. Cliquez sur le cadenas → Microphone → Autoriser')
```
Ecosia ne supporte pas Web Speech API → toujours utiliser Chrome ou Edge.

### PDF

Génération côté client avec jsPDF. Contient : en-tête hôpital, identité patient, fiche complète (EVA avec barre de couleur), notes cliniques. Nom du fichier : `MedFlow_{Nom}_{date}.pdf`.

---

## app borne/ — Kiosque Raspberry Pi

Conçue pour un **écran tactile 7" en paysage (1024×600)**, entièrement responsive via `100vw`/`100vh` + `clamp()`. Fonctionne aussi sur d'autres résolutions sans modification.

### Flux

1. Patient tape son code 6 chiffres sur le numpad
2. `GET Firebase /fiches/{code}.json` → vérifie que le code existe
3. Encode l'URL NFC : `SOIGNANT_URL_OVERRIDE + '#ref/' + code`
   - URL courte et permanente — les données sont dans Firebase, pas dans l'URL
4. Tente d'écrire la puce dans cet ordre :
   - **Service Python** (localhost:5000 `/write`) → ACR122U via PC/SC
   - **Web NFC API** (NDEFReader) → Android Chrome uniquement
   - **Fallback** → affiche l'URL à copier dans NFC Tools
5. Succès → auto-reset dans 5s. Erreur → auto-reset dans 3s.

### Principe clé

Le tag NFC est un **identifiant permanent**. L'URL encodée ne change jamais.
Firebase contient le dossier qui s'enrichit à chaque consultation. Aucune
expiration — les données sont conservées indéfiniment.

### Constante URL soignant

```javascript
const SOIGNANT_URL_OVERRIDE = 'https://medflow-soignant.netlify.app/';
```
`getSoignantUrl()` utilise `SOIGNANT_URL_OVERRIDE` en priorité, sinon auto-détecte
si la borne est sur HTTPS Netlify ou sur localhost.

---

## Service NFC local (Flask + ACR122U)

### Sur Linux / Raspberry Pi : `kiosk_service.py`

**Dépendances :**
```bash
sudo apt update
sudo apt install python3-flask python3-flask-cors python3-pyscard pcscd -y
sudo systemctl start pcscd
sudo systemctl enable pcscd
```

⚠ **pcscd doit être actif** (contrairement à nfcpy qui entre en conflit avec pcscd, pyscard en a besoin).

**Lancement :**
```bash
python3 kiosk_service.py
# → http://localhost:5000
```

**Vérification ACR122U :**
```bash
lsusb           # doit afficher: 072f:2200 Advanced Card Systems, Ltd ACR122U
python3 -c "from smartcard.System import readers; print(readers())"
# → ['ACS ACR122U PICC Interface 00 00']
```

**Problème d'alimentation ACR122U sur RPi :**
- Utiliser le chargeur officiel RPi 5.1V 3A
- Si le lecteur ne s'allume pas au boot : brancher après le démarrage du RPi
- Ajouter `usb_max_current_enable=1` dans `/boot/firmware/config.txt` si le problème persiste

---

### Sur Windows : `kiosk_service_windows.py`

**Pas de compilation requise.** Utilise `ctypes` + `winscard.dll` (natif Windows).

```bash
# Installation Flask uniquement (pas de pyscard)
"C:\Users\DELL\AppData\Local\Python\pythoncore-3.14-64\python.exe" -m pip install flask flask-cors

# Lancement via le .bat sur le bureau :
C:\Users\DELL\Desktop\lancer_borne.bat
```

⚠ Ne pas utiliser `python` ou `python3` en ligne de commande sur ce PC — ils pointent
vers le stub Windows Store. Toujours utiliser le chemin complet :
`C:\Users\DELL\AppData\Local\Python\pythoncore-3.14-64\python.exe`

---

## Installation borne kiosk sur Raspberry Pi

### Setup complet (une fois)

```bash
# 1. Cloner / copier les fichiers sur le RPi
cp -r /media/polo/<USB>/ ~/medflow-borne/

# 2. Installer les dépendances
sudo apt install python3-flask python3-flask-cors python3-pyscard pcscd unclutter chromium-browser -y
sudo systemctl enable pcscd && sudo systemctl start pcscd

# 3. Lancer le script d'installation kiosk
cd ~/medflow-borne
bash install_kiosk.sh

# 4. Redémarrer
sudo reboot
```

### Ce que fait `install_kiosk.sh`

1. **Service systemd** `/etc/systemd/system/medflow.service` → lance `kiosk_service.py` au boot, redémarre si crash
2. **LXDE autostart** `~/.config/lxsession/LXDE-pi/autostart` :
   - Désactive l'économiseur d'écran (`xset s off / -dpms / s noblank`)
   - Lance Chromium en mode `--kiosk` sur `http://localhost:5000`
   - Lance `unclutter` pour masquer le curseur
3. **Taskbar** : force `autohide=1`

### Accès maintenance (sans clavier)

```bash
# Via SSH (recommandé)
ssh pi@<IP_du_RPi>
sudo systemctl stop medflow
# → Chromium se ferme
```

### Quitter la borne (avec clavier branché)

- `Alt+F4` → ferme Chromium
- Puis : `sudo systemctl stop medflow`

---

## URLs de déploiement Netlify

```
Patient  : https://medflow-patient.netlify.app/
Soignant : https://medflow-soignant.netlify.app/
Borne    : https://medflow-borne.netlify.app/  (référence uniquement, la borne tourne en local)
Landing  : à déployer depuis landing/           (page vitrine Station F / investisseurs)
```

Chaque site est déployé depuis son sous-dossier respectif (`patient/`, `soignant/`, `borne/`, `landing/`).

---

## Configuration Firebase

Base de données : `https://medflow-98d3e-default-rtdb.europe-west1.firebasedatabase.app`

Structure :
```json
/fiches/{code_6_chiffres} = {
  "data": { "p": "Jean", "n": "Dupont", "m": "Douleur thoracique", ... },
  "ts": 1716000000000
}
```

Les clés compactes (`p`, `n`, `m`…) sont définies par `NFC_KEY_MAP` dans chaque app. TTL 30 min vérifié côté client via le champ `ts`.

---

## Développement local

Aucun build requis. Pour éviter les restrictions CORS avec Firebase, servir depuis un serveur HTTP :

```bash
# Python
cd MedFlow3app && python -m http.server 8080
# Accès : http://localhost:8080/patient/

# Node.js
npx live-server MedFlow3app --port=8080
```

L'ouverture directe en `file://` fonctionne pour patient/ et soignant/ mais pas pour la borne (localhost:5000 requis + SOIGNANT_URL_OVERRIDE doit être https).

---

## Contexte business & candidatures

**Fondateur** : Paul-Anatolie Vienne, 19 ans, ECE Paris (ING1)
**Contact** : paul.anatolie.vienne@gmail.com · +33 6 47 41 29 47
**LinkedIn** : linkedin.com/in/paulanatolievienne

**Candidature Station F × Doctolib** (mai 2026) — programme healthtech
- Catégorie : *Across the patient journey* (care coordination + IoT)
- Stade : MVP bootstrapped, 0 utilisateur, 0 financement
- Pitch deck : à finaliser
- Vidéo démo : à enregistrer (script rédigé, 1min20, en français)

**Interlocuteurs identifiés (non contactés formellement)**
- ANS (Agence du Numérique en Santé) : contact@esante.gouv.fr
- AP-HP Innovation : innovation@aphp.fr
- Bpifrance i-Nov : inov@bpifrance.fr
- Directrice de clinique privée IDF (validation terrain du problème)

---

## Sécurité (MVP démo seulement)

| Risque | Sévérité | Emplacement |
|---|---|---|
| Clé API Mistral exposée dans le HTML | CRITIQUE | patient/, soignant/ |
| Données médicales dans Firebase en clair | HAUTE | Firebase |
| Aucune authentification | HAUTE | toutes les apps |
| TTL Firebase vérifié côté client uniquement | MOYENNE | client JS |
| kiosk_service sur localhost sans auth | FAIBLE | réseau local uniquement |

---

## Version précédente : Medflow_Propre

Le dossier `../Medflow_Propre/` est la version **complète et plus complexe** du MVP. Elle a été conservée comme référence.

### Ce qu'elle contenait de plus

- **Interface unique** : une seule app avec toggle Patient / Professionnel
- **Mode Professionnel** : tableau de bord, file d'attente, agenda (mockup), stats
- **Login fictif** : écran de connexion avec toggle de mode
- **Traducteur médical multilingue** (Mistral, 6 langues)
- **Onglet Documents** : ordonnances, résultats, factures (mockup)
- **Animations avancées** : effet machine à écrire, orbes flottants login, shimmer hover
- **NFC intégré** dans la même interface : modal génération + viewer NFC avec PIN
- **Borne kiosque** : `kiosk.html` standalone + `kiosk_service.py` (utilisait nfcpy, incompatible pcscd)
- **Notes vocales** dans le mode Pro

### Pourquoi MedFlow3app ?

`Medflow_Propre` était trop complexe à présenter comme MVP. MedFlow3app simplifie radicalement :
- **Pas de login** (NFC = identité)
- **Pas de traducteur** (scope MVP réduit)
- **3 apps séparées** = 3 rôles clairs (patient / médecin / borne)
- **Design épuré** : palette pastel, pas d'effets visuels superflus
