# MedFlow — CHI Robert Ballanger

## Présentation

Application web de **pré-consultation médicale assistée par IA** pour le CHI Robert Ballanger (Aulnay-sous-Bois, 93). Un chatbot IA (Alice) recueille les informations patient en 14 étapes structurées, génère une fiche médicale et exporte un PDF. Deux modes de démonstration : **Patient** et **Professionnel de santé**.

Statut : **MVP fonctionnel en mode démo**, aucune persistance côté serveur.

---

## Architecture

### Stack technique

| Couche | Techno |
|---|---|
| Frontend | Vanilla JS + HTML5 + CSS3 (aucun framework) |
| Typographie | Inter (Google Fonts) |
| IA | Mistral AI API (`mistral-small-latest`) |
| PDF | jsPDF 2.5.1 + AutoTable 3.5.28 (CDN) |
| Icônes | Font Awesome 6.4.0 (CDN) |
| Backend | **Aucun** (frontend-only) |
| Base de données | **Aucune** (état en mémoire `window.App`) |

### Structure des fichiers

```
Medflow_Propre/
├── index.html          # Entrée unique — HTML, modales, onglets patient + pro, modale NFC + viewer NFC
├── js/
│   ├── config.js       # Clé API, prompts Mistral, constantes, STEP_LABELS/FIELDS
│   ├── app.js          # État global, navigation, login, mode Patient/Pro, sidebar mobile
│   ├── alice.js        # Chatbot, appels Mistral, détection recadrage, extraction JSON
│   ├── fiche.js        # Rendu HTML de la fiche médicale
│   ├── pdf.js          # Génération PDF avec jsPDF
│   ├── docs.js         # Gestion documents (ordonnances, résultats, factures)
│   ├── translator.js   # Traducteur médical multilingue (Mistral)
│   └── nfc.js          # Encodage NFC, génération URL sécurisée PIN, viewer fiche scanné
└── css/
    ├── base.css        # Variables CSS, reset, police Inter, keyframes
    ├── layout.css      # Sidebar, header, responsive (mobile/tablette), bottom nav
    └── components.css  # Composants UI, vues pro, mode toggle, NFC modal + viewer, responsive
```

### État global (`window.App`)

```javascript
window.App = {
  lang, langName, langFlag, langLocale,  // Langue active
  ficheData: {},      // Données patient extraites (14 champs)
  msgHist: [],        // Historique de conversation Mistral
  started: false,     // Session Alice démarrée
  ficheReady: false,  // Fiche générée par extraction Mistral
  currentStep: 0,     // Étape CONFIRMÉE (0–14) — n'avance que si Alice accepte
  mode: 'patient',    // 'patient' | 'pro'
}
```

### Flux de données

```
Saisie patient → Alice (chat) → API Mistral (conversation)
                                        ↓
                              Réponse Alice
                                        ↓
                     Alice recadre ?──Oui──→ currentStep inchangé, champ non rempli
                              │ Non
                              ↓
                     updateLivePreview(currentStep, réponse)
                     currentStep++
                              ↓
                     Fin étape 14 → Extraction JSON (Mistral)
                              ↓
                     App.ficheData → Rendu fiche + PDF
                              ↓
                     Mode Pro actif ? → updateProViews()
```

---

## Modes de démonstration

### Toggle Patient / Professionnel

Un pill toggle est visible sur l'écran de login ET dans le header de l'app (toujours accessible). Il appelle `setMode('patient' | 'pro')` qui :
- Affiche/masque les groupes de nav correspondants (`#nav-patient` / `#nav-pro`)
- Met à jour le badge sidebar et les boutons toggle
- Reconfigure la bottom nav mobile (`MOBILE_NAV_CONFIGS`)
- Ouvre l'onglet par défaut du mode
- Appelle `updateProViews()` si mode pro + fiche déjà générée

### Mode Patient (5 onglets)

| Onglet | ID | Contenu |
|---|---|---|
| Alice | `tab-alice` | Chat 14 étapes + aperçu live |
| Ma Fiche | `tab-fiche` | Fiche médicale générée |
| Rendez-vous | `tab-rdv` | Timeline (statique) |
| Documents | `tab-docs` | Ordonnances, résultats, factures |
| Traducteur | `tab-trad` | Traduction médicale multilingue |

### Mode Professionnel (5 onglets)

| Onglet | ID | Contenu |
|---|---|---|
| Tableau de bord | `tab-pro-dashboard` | 4 stats cards + fiches Alice reçues + agenda |
| File d'attente | `tab-pro-queue` | Patients du jour avec statut, EVA, badge Alice |
| Notes cliniques | `tab-pro-notes` | Fiche Alice en référence + éditeur de notes |
| Agenda | `tab-rdv` | Partagé avec mode patient |
| Traducteur | `tab-trad` | Partagé avec mode patient |

**Scénario de démo recommandé :**
1. Mode Patient → compléter la conversation avec Alice
2. Basculer sur **Pro** → la fiche apparaît dans le dashboard et la file d'attente
3. Cliquer **Consulter** → notes cliniques avec la fiche Alice comme référence à gauche

---

## Alice — Questionnaire adaptatif

### Prompt (`config.js` — `buildSystemPrompt`)

Le prompt est passé d'un parcours linéaire rigide à un questionnaire **adaptatif selon le contexte** :

- **Étape 6 (symptômes)** : Alice demande le caractère selon le motif (brûlure/pression/élancement pour une douleur ; frissons/sueurs pour de la fièvre ; repos/effort pour une gêne respiratoire)
- **Étape 7 (temporalité)** : inclut maintenant le mode d'apparition (soudain ou progressif)
- **Étape 8 (EVA)** : si EVA ≥ 7, Alice demande automatiquement les facteurs aggravants/soulageants
- **Étape 9 (localisation)** : inclut l'irradiation (ex : douleur thoracique → bras, mâchoire, dos ?)
- **Étape 14 (impact)** : inclut le contexte récent (voyage, stress, chute)
- **Urgences** : liste étendue (AVC — paralysie soudaine, maux de tête "coup de tonnerre")

Les `STEP_LABELS` et `STEP_PARTS` reflètent ces nouvelles étapes (`STEP_FIELDS` inchangés — 14 champs identiques).

---

## Alice — Logique de progression

### Correction clé (alice.js)

`App.currentStep` n'avance que si Alice **confirme** la réponse (passe à la question suivante). Si Alice recadre (redemande), l'étape reste inchangée et le champ de l'aperçu n'est pas mis à jour.

```javascript
// Détection de recadrage dans _isRecadrage(reply) — alice.js
// Patterns : "Pouvez-vous préciser", "Je n'ai pas compris", "Pourriez-vous", etc.

if (!_isRecadrage(reply) && App.currentStep < 14) {
  updateLivePreview(App.currentStep, lastUserText);
  App.currentStep++;
  updateProgress(App.currentStep);
}
```

La fiche finale est générée par extraction Mistral (analyse du dialogue complet) — indépendante du compteur d'étapes, toujours correcte même avec des échanges de clarification.

### Prompts Mistral

**`buildSystemPrompt(langCode)`** — `config.js:37`
Prompt Alice : rôle hospitalier, max 140 chars/message, parcours 14 étapes, urgences SAMU 15, phrase de fin exacte.

**`EXTRACTION_PROMPT`** — `config.js:88`
Extracteur JSON : analyse le dialogue, retourne 14 champs, règles de validation (âge = chiffre seul, EVA = 0–10, "non" si absence).

| Appel | Modèle | max_tokens | temperature |
|---|---|---|---|
| Chat Alice | `mistral-small-latest` | 180 | 0.3 |
| Extraction JSON | `mistral-small-latest` | 600 | 0 |
| Traduction | `mistral-small-latest` | 300 | 0.1 |

---

## Responsive & Design

### Breakpoints

| Breakpoint | Comportement |
|---|---|
| > 1100px | Sidebar 260px, aperçu Alice 420px |
| ≤ 1100px | Sidebar 220px, aperçu Alice 300px |
| ≤ 767px | Sidebar masquée (drawer), bottom nav fixe, colonne unique |

### Mobile (≤ 767px)

- **Sidebar** : drawer latéral (`position: fixed`, `transform: translateX(-100%)`) activé par hamburger
- **Bottom nav** : 5 items fixes en bas, reconfigurée selon le mode actif
- **Aperçu live** : masqué (`.preview-col { display: none }`)
- **Chat input** : `font-size: 16px` pour éviter le zoom iOS automatique
- Fonctions JS : `toggleSidebar()`, `openSidebar()`, `closeSidebar()` dans `app.js`

---

## Points critiques de sécurité

> Ne pas déployer en production en l'état

| Risque | Sévérité | Fichier |
|---|---|---|
| Clé API Mistral exposée dans le frontend | CRITIQUE | `js/config.js:7` |
| Aucune authentification réelle | HAUTE | `js/app.js` — `doLogin()` |
| Données patient en mémoire JS uniquement | HAUTE | refresh = perte totale |
| Aucun chiffrement des données médicales | HAUTE | — |
| Aucune conformité RGPD/HDS documentée | HAUTE | — |

---

## Commandes de développement

Aucun build process — ouvrir directement `index.html` dans un navigateur.

```bash
# Python
python -m http.server 8080

# Node.js
npx live-server
```

---

## Conventions de code

- **Vanilla JS uniquement** — pas de framework, pas de bundler
- **Fonctions globales** dans leurs fichiers respectifs, accessibles via `window`
- **État centralisé** dans `window.App` — ne pas créer d'état local dans les modules
- **`App.currentStep`** = étape confirmée uniquement (jamais incrémenter sans réponse Alice validée)
- **CSS** : variables → `base.css`, layout/responsive → `layout.css`, composants/pro → `components.css`
- Commentaires de section : `/* ─── TITRE ─── */`

---

## Roadmap MVP → Production

1. **Backend** (Node.js/Express ou FastAPI) — proxy clé API Mistral, authentification
2. **Base de données** (PostgreSQL) — patients, consultations, documents
3. **Authentification** JWT avec rôles (patient, soignant, admin)
4. **Hébergement HDS** (hébergeur de données de santé certifié — obligatoire en France)
5. **Conformité RGPD** — consentement explicite, droit à l'oubli, DPO, DPA Mistral

---

## Animations & effets visuels (implémentés)

### Keyframes (`base.css`)

| Keyframe | Usage |
|---|---|
| `floatOrb` | Orbes de lumière animés sur l'écran de login (`::before`/`::after`) |
| `heartbeat` | Icônes brand sidebar + login — 2 battements par cycle de 3s |
| `shimmer` | Sweep lumineux diagonal au hover sur les boutons primaires |
| `alicePulse` | Halo pulsant sur l'avatar Alice |

### Alice — Effet machine à écrire (`alice.js`)

`addAliceBubble(text)` affiche les messages caractère par caractère (11–23ms/char aléatoire). Nouvelle structure DOM :

```
msg-wrap.alice
  alice-row (flex row)
    alice-av  (cercle gradient bleu→teal + fa-heartbeat + alicePulse)
    alice-content (colonne)
      msg-sender ("Alice")
      msg-bubble.alice
```

`addFicheReadyBubble()` utilise la même structure avec le même avatar.

### Boutons primaires (`components.css` + `layout.css`)

`.btn-primary` et `.btn-start-login` ont un `::after` pseudo-element qui déclenche `animation: shimmer` au hover — sweep blanc diagonal.

### Stat cards pro (`components.css`)

Bordure top colorée par rang (bleu / vert / orange / teal). Le compteur "Fiches Alice" est animé via `_animateCount(el, target)` — easing cubic out, 700ms — à chaque appel de `updateProViews()`.

### Login screen (`layout.css`)

`#login-screen` en `position: relative; overflow: hidden` pour deux orbes flottants pseudo-éléments (700px + 500px, `floatOrb` en `alternate`/`alternate-reverse`). La `.login-card` est en `z-index: 1`.

---

## Intégration NFC (implémentée)

### Matériel recommandé

| Article | Référence | Prix |
|---|---|---|
| Puces NFC | NTAG215, 504 octets, 25mm (LDERFIV, 60 pièces) | ~8€ |
| Lecteur/encodeur USB | ACR122U (LianShi ou ACS original) | ~30-38€ |
| Logiciel d'encodage | NFC Tools (gratuit, Windows/Mac) | 0€ |

**À ne pas confondre :** RFID 125 kHz (EM4100) ≠ NFC 13.56 MHz. Seul le NFC est lisible par les smartphones.

### Architecture URL (sans backend)

La fiche est encodée **dans l'URL elle-même** (pas de serveur requis) :

```
index.html#nfc/{b64_fiche_compacte}
```

- `b64_fiche_compacte` : JSON avec clés courtes (`p`=prénom, `n`=nom, `m`=motif…) encodé en base64
- Taille totale URL : ~280–350 caractères → tient dans les 504 octets NTAG215
- Aucune authentification pour l'instant (MVP démo)

### Fonctions clés (`js/nfc.js`)

| Fonction | Rôle |
|---|---|
| `generateNfcUrl(ficheData)` | Compresse + encode la fiche en base64 dans l'URL |
| `decodeNfcData(b64)` | Reconstruit la fiche depuis l'URL |
| `copyNfcToClipboard()` | Copie l'URL dans le presse-papiers |
| `openNfcModal()` | Ouvre la modale d'encodage (depuis aperçu ou onglet Fiche) |
| `generateNfcFromModal()` | Génère l'URL et l'affiche dans la modale |
| `writeNfcFromApp()` | Encode via Web NFC API (Android Chrome uniquement) |
| `checkNfcRoute()` | Vérifie au chargement si l'URL est un lien NFC → affiche viewer |
| `renderNfcFiche(data)` | Rendu HTML de la fiche dans le viewer |

### Flux complet

```
Alice termine → bouton "Encoder NFC" apparaît (aperçu + onglet Fiche)
        ↓
Soignant clique "Générer l'URL" → URL affichée + bouton copier
        ↓
Soignant copie l'URL dans NFC Tools + pose puce sur ACR122U → encodée
        ↓
Patient porte la puce (bracelet, sticker dossier)
        ↓
Soignant scanne la puce → navigateur ouvre index.html#nfc/{b64}
        ↓
Viewer NFC s'affiche (plein écran) → fiche complète affichée directement
```

### Sécurité (MVP démo — sans authentification)

- La fiche est accessible à quiconque dispose de l'URL → **ne pas utiliser avec de vraies données patient**
- L'URL n'expire pas et ne contient aucun secret
- **Production** : JWT signé côté backend + expiration temporelle + authentification soignant

---

## Axes d'amélioration restants

### P0 — Bloquants production

- **Clé API exposée** (`config.js:7`) → proxy backend (Cloudflare Worker ou Vercel function, ~2h)
- **Auth fictive** → JWT réel avec rôles (~2 jours)

### P1 — Qualité démo

- **Bouton "Recommencer"** — actuellement reload de page obligatoire (~1h)
- **`sessionStorage`** — survive au refresh (~1h)
- **`response_format: json_object`** sur l'extraction Mistral — JSON garanti à 100% (~30 min)
- **Langue non persistée** — changer de langue en cours de conversation incohérent (~2h)

### P2 — Scalabilité

- Migration **Vite + ES modules** — remplacer les globals `window.*` (~1 jour)
- **I18N de l'UI** — interface en français uniquement alors qu'Alice parle 6 langues (~3h)

### P3 — Conformité

- RGPD article 9 (données de santé = catégorie spéciale)
- DPA signé avec Mistral avant tout transit de données patient réelles
- Audit log de chaque consultation
- Certification HDS de l'hébergeur
