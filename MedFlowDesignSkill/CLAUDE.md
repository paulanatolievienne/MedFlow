# MedFlow · MedFlowDesignSkill

## Présentation du projet

**MedFlow** est une solution de **continuité du dossier médical patient basée sur NFC**. Un chatbot IA nommé **Alice** collecte les informations médicales du patient en pré-consultation, génère une fiche structurée, et l'encode sur une puce NFC portée par le patient. N'importe quel soignant, dans n'importe quel hôpital, peut scanner le bracelet pour accéder au dossier complet et l'enrichir.

**Problème adressé** : lors d'un transfert inter-hôpital, 100 à 150 pages sont imprimées, confiées à un ambulancier, et re-scannées à l'arrivée. Aucune continuité numérique.

**Statut** : MVP fonctionnel. Candidature en cours au programme **Station F × Doctolib** (mai 2026). Pas de backend sécurisé, pas d'authentification réelle. À ne pas utiliser avec de vraies données patient.

---

## Ce dossier : MedFlowDesignSkill (version premium redesign)

Refonte complète de `MedFlow3app` avec un **design premium healthcare** (Stripe/Linear appliqué au médical). Généré avec le skill UI/UX Pro Max. Même logique métier, même stack, nouveau design system.

```
MedFlowDesignSkill/
├── patient/
│   ├── index.html              → App patient : Alice chatbot IA (7 étapes) + fiche + code borne
│   └── assets/
│       └── alice-avatar.webp   → Avatar Alice (docteure dessin animé, blouse blanche)
├── soignant/index.html         → App médecin : fiche NFC + notes vocales IA + PDF + Firebase
├── borne/index.html            → Kiosque RPi (1024×600, tactile) : code → écriture NFC
├── landing/index.html          → Landing page EN/FR bilingue (Station F / investisseurs)
└── CLAUDE.md                   → Ce fichier
```

> Les scripts Python Flask (kiosk_service.py, install_kiosk.sh, etc.) restent dans `MedFlow3app/borne/` — ils ne sont pas modifiés par le redesign.

---

## Principe de fonctionnement

```
Patient (téléphone)            Borne NFC (RPi)               Médecin (tout device)
─────────────────────          ────────────────────           ─────────────────────
1. Ouvre patient/              3. Tape le code 6 ch.          5. Scanne la puce NFC
2. Parle à Alice (7 étapes)    4. Borne récupère la           6. Ouvre soignant/#nfc/…
   → Fiche générée par IA         fiche (Firebase)               → Fiche affichée
   → Code 6 ch. (Firebase)        → Génère l'URL HTTPS           → Notes vocales IA
                                    → Écrit l'URL NFC              → Export PDF
                                      sur la puce bracelet
```

---

## Stack technique

| Couche | Techno |
|---|---|
| Frontend | Vanilla JS + HTML5 + CSS3 (aucun framework) |
| Typographie | Inter (Google Fonts CDN) |
| Icônes | Font Awesome 6.4.0 (CDN) |
| IA | Mistral AI API (`mistral-small-latest`) |
| Stockage temporaire | Firebase Realtime Database (REST, sans SDK) |
| NFC Android | Web NFC API (`NDEFReader`) |
| NFC Linux/RPi | pyscard (PC/SC) via service Flask localhost:5000 (dans MedFlow3app/borne/) |
| NFC Windows | ctypes + winscard.dll via service Flask localhost:5000 (dans MedFlow3app/borne/) |
| PDF | jsPDF 2.5.1 + AutoTable 3.5.28 (CDN) — soignant/ uniquement |
| Voix | Web Speech API (`SpeechRecognition`) + Mistral pour structuration |

---

## Design system (MedFlowDesignSkill)

Refonte complète par rapport à `MedFlow3app`. Style : **premium healthcare sombre**, glassmorphism, inspiré Stripe/Linear.

### Palette

| Variable CSS | Valeur | Usage |
|---|---|---|
| `--primary` | `#0891B2` | Couleur principale, boutons, liens |
| `--primary-light` | `#22D3EE` | Accents, glows, highlights |
| `--primary-dark` | `#0E7490` | Headers, états actifs |
| `--primary-darker` | `#0C6A82` | Footer FR, boutons hover |
| `--primary-bg` | `#ECFEFF` | Fond teinté très clair |
| `--dark` | `#060F1E` | Hero dark, fond borne |
| `--dark-2` | `#0A1628` | Sections sombres |
| `--dark-3` | `#0F1E35` | Cards sombres |
| `--bg` | `#F8FAFB` | Fond clair général |
| `--surface` | `#FFFFFF` | Cards, surfaces |
| `--border` | `#E2E8F0` | Séparateurs |
| `--text` | `#0F172A` | Texte principal |
| `--text-muted` | `#64748B` | Texte secondaire |
| `--success` | `#059669` | Succès, EVA bas |
| `--warning` | `#D97706` | Avertissement, EVA moyen |
| `--danger` | `#DC2626` | Erreur, EVA élevé |

### Typographie

- **Police** : Inter (Google Fonts CDN)
- **Titres** : 700–800, `letter-spacing: -0.02em` à `-0.04em`
- **Corps** : 400–500, `line-height: 1.6`
- **Taille min mobile** : 15px corps, 13px labels

### Effets

- **Glassmorphism** : `background: rgba(255,255,255,0.08); backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.12)`
- **Border-radius** : `--r: 12px`, `--r-sm: 8px`, `--r-lg: 20px`
- **Ombres** : `--shadow-sm: 0 2px 10px rgba(0,0,0,0.07)`, `--shadow-md: 0 8px 32px rgba(0,0,0,0.09)`, `--shadow-lg: 0 20px 60px rgba(0,0,0,0.15)`
- **Animations** : `scroll-reveal` (IntersectionObserver, `translateY(30px) → 0`), transitions `200–300ms ease`

---

## app patient/ — Alice chatbot (7 étapes)

### Différences vs MedFlow3app

- **7 étapes** au lieu de 14 (questions fusionnées, parcours plus rapide)
- **Avatar Alice** : image `assets/alice-avatar.webp` (docteure dessin animé)
- **Design** : header gradient teal, progress bar blanche, bulles glassmorphism
- **Header** : "Pré-consultation IA" (plus de référence à CHI Robert Ballanger)

### Les 7 étapes d'Alice

```
1. Prénom + nom
2. Âge
3. Motif de consultation
4. Description des symptômes + intensité (0–10)
5. Localisation + durée + irradiation
6. Allergies + médicaments actuels
7. Antécédents médicaux / opérations / autres informations importantes
```

### Constantes

```javascript
const MISTRAL_API_KEY = "tGa84drbE90UC17Tr1WmpfTd7RDrScSt";
const FIREBASE_URL    = "https://medflow-98d3e-default-rtdb.europe-west1.firebasedatabase.app";
```

### Points critiques

- Clé API Mistral hardcodée → **jamais en production**
- Détection fin de conversation : `reply.includes('Fiche terminée')`
- Progression : `App.step / 7 * 100`
- Extraction JSON : second appel Mistral avec `EXTRACTION_PROMPT` (température 0)
- Stockage fiche : `PUT Firebase /fiches/{code}.json` avec TTL (champ `ts`)

---

## app soignant/ — Vue fiche + notes + PDF

### Différences vs MedFlow3app

- **Design** : header gradient, cards glassmorphism, barre EVA en dégradé
- **En-tête PDF** : "MedFlow · Fiche de pré-consultation IA"
- **Pied de page PDF** : "Généré par Alice · MedFlow · Document non contractuel"
- **Barre EVA** : `background: linear-gradient(90deg, #059669 0%, #D97706 55%, #DC2626 100%)`
- **Header** : "Espace soignant" (plus de référence à CHI Robert Ballanger)

### Fonctionnement (inchangé)

**Via NFC :** `location.hash` = `#nfc/{b64}` → `decodeNfcData(b64)` → `loadFiche(data)`

**Via code :** Médecin entre 6 chiffres → `GET Firebase /fiches/{code}.json`

**Notes vocales :** `SpeechRecognition (fr-FR)` → transcript → Mistral structuration (temp 0.15) → textarea

**Sauvegarde :** `PATCH Firebase /fiches/{code}.json` avec champ `notes`

---

## app borne/ — Kiosque Raspberry Pi

### Différences vs MedFlow3app

- **Design dark** : fond `#060F1E`, accents teal
- **Numpad** : `aspect-ratio: 1.4`, animation `scale(0.94)` au press
- **Header** : "Kiosque d'encodage NFC"

### Flux (inchangé)

1. Patient tape son code 6 chiffres
2. `GET Firebase /fiches/{code}.json` → vérifie existence
3. Construit l'URL : `SOIGNANT_URL_OVERRIDE + '#ref/' + code`
4. Écriture NFC dans l'ordre : Python service → Web NFC API → fallback URL
5. Auto-reset : 5s succès, 3s erreur

### Constante URL soignant

```javascript
const SOIGNANT_URL_OVERRIDE = 'https://medflow-soignant.netlify.app/';
```

---

## app landing/ — Page vitrine bilingue EN/FR

### Fonctionnalités

- **Toggle langue EN/FR** avec attributs `data-i18n` + objet `translations`
- **Thème FR** ("bright") : hero teal au lieu de dark navy, nav blanche, footer teal
- **Thème EN** (défaut) : hero dark navy `#060F1E`, glassmorphism

### Sections

| Section | Contenu |
|---|---|
| Nav | Logo + liens ancres + toggle EN/FR |
| Hero | Headline, sous-titre, 2 CTAs, 3 stats animées (compteurs JS) |
| Problem | 3 pain points avec icônes |
| Solution | 4 étapes du flow NFC |
| Demo | Embed YouTube `https://www.youtube.com/watch?v=9rSA9IqBAV4` |
| Traction | 2 témoignages professionnels de santé |
| Roadmap | 4 jalons (MVP → Certif → Déploiement → Scale) |
| CTA Final | Bouton contact fondateur |
| Footer | Liens + copyright |

### Section Traction — témoignages

- **Directrice de clinique, Groupe Ramsès** : valide le problème des pages imprimées + gain de temps
- **Radiologue & propriétaire de cliniques privées, Île-de-France** : intérêt confirmé, gain de temps

### Système i18n

```javascript
// Appel
setLang('fr'); // ou 'en'

// Attributs HTML
<span data-i18n="hero.headline">Patient records that travel with the patient.</span>

// Objet translations
const translations = { en: { ... }, fr: { ... } };
```

### Thème bright (FR)

```css
body.bright .hero {
  background: radial-gradient(...), linear-gradient(135deg, #0f4a52 0%, #0E7490 55%, #0891B2 100%);
}
body.bright .nav { background: rgba(255,255,255,0.92); }
body.bright .roadmap { background: var(--bg); }
body.bright footer { background: var(--primary-darker); }
```

---

## Configuration Firebase

Base : `https://medflow-98d3e-default-rtdb.europe-west1.firebasedatabase.app`

```json
/fiches/{code_6_chiffres} = {
  "data": { "p": "Jean", "n": "Dupont", "m": "Douleur thoracique", ... },
  "ts": 1716000000000,
  "notes": "Note dictée par le médecin..."
}
```

Clés compactes (`p`, `n`, `m`…) définies par `NFC_KEY_MAP` dans chaque app. TTL 30 min vérifié côté client via `ts`.

---

## URLs de déploiement Netlify

```
Patient  : https://medflow-patient.netlify.app/
Soignant : https://medflow-soignant.netlify.app/
Borne    : (tourne en local sur RPi, Netlify = référence URL uniquement)
Landing  : à déployer depuis landing/
```

---

## Développement local

Aucun build requis.

```bash
# Python
cd MedFlowDesignSkill && python -m http.server 8080
# Accès : http://localhost:8080/patient/
#         http://localhost:8080/soignant/
#         http://localhost:8080/landing/

# Node.js
npx live-server MedFlowDesignSkill --port=8080
```

> `file://` fonctionne pour patient/ et soignant/ mais pas pour la borne (localhost:5000 requis).

Pour la borne : lancer d'abord `kiosk_service_windows.py` (dans `MedFlow3app/borne/`) via `lancer_borne.bat` sur le bureau.

---

## Contexte business & candidatures

**Fondateur** : Paul-Anatolie Vienne, 19 ans, ECE Paris (ING1)
**Contact** : paul.anatolie.vienne@gmail.com · +33 6 47 41 29 47
**LinkedIn** : linkedin.com/in/paulanatolievienne

**Candidature Station F × Doctolib** (mai 2026) — programme healthtech
- Catégorie : *Across the patient journey* (care coordination + IoT)
- Stade : MVP bootstrapped, 0 utilisateur, 0 financement externe
- Vidéo démo : https://www.youtube.com/watch?v=9rSA9IqBAV4

**Validations terrain**
- Directrice de clinique, **Groupe Ramsès** : confirme le problème des pages imprimées, gain de temps à l'admission
- Radiologue & propriétaire de cliniques privées, **Île-de-France** : intérêt pour gain de temps inter-établissements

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

## Différences résumées vs MedFlow3app

| Aspect | MedFlow3app | MedFlowDesignSkill |
|---|---|---|
| Design | Pastel clinique, bords carrés | Premium dark/teal, glassmorphism |
| Alice | 14 étapes | 7 étapes (fusionnées) |
| Landing | Anglais uniquement | Bilingue EN/FR + thème bright FR |
| Traction | Absente | Section avec 2 témoignages |
| Vidéo démo | Absente | YouTube embed |
| Avatar Alice | Icône FA | Image webp docteure avatar |
| CHI Robert Ballanger | Présent | Supprimé partout |
| Scripts NFC (Flask) | Dans borne/ | Restent dans MedFlow3app/borne/ |
