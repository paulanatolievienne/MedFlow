/* ══════════════════════════════════════════
   NFC — Encodage + Lecture de puces patient
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */

/* ─── Mapping champs → clés courtes (compression URL) ─── */
const NFC_KEY_MAP = {
  prenom:'p', nom:'n', age:'a', adresse:'ad',
  motif:'m', symptomes:'s', temporalite:'du',
  intensite:'ev', localisation:'lo', antecedents:'at',
  allergies:'al', traitements:'tr', hygiene:'hy', impact:'im',
};
const NFC_KEY_UNMAP = Object.fromEntries(
  Object.entries(NFC_KEY_MAP).map(([k, v]) => [v, k])
);


/* ─── Compresser la fiche (clés courtes + troncature à 70 chars) ─── */
function _compactFiche(ficheData) {
  const out = {};
  for (const [full, short] of Object.entries(NFC_KEY_MAP)) {
    const val = ficheData[full];
    if (val && val !== '' && val !== 'non') out[short] = String(val).slice(0, 70);
  }
  return out;
}

function _expandFiche(compact) {
  const out = {};
  for (const [short, val] of Object.entries(compact)) {
    out[NFC_KEY_UNMAP[short] || short] = val;
  }
  return out;
}


/* ─── Générer l'URL NFC ─── */
function generateNfcUrl(ficheData) {
  const compact = _compactFiche(ficheData);
  const b64     = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
  const base    = location.origin + location.pathname;
  return `${base}#nfc/${b64}`;
}


/* ─── Décoder les données fiche depuis la b64 ─── */
function decodeNfcData(b64) {
  try {
    return _expandFiche(JSON.parse(decodeURIComponent(escape(atob(b64)))));
  } catch {
    return null;
  }
}


/* ─── Copier l'URL dans le presse-papiers ─── */
function copyNfcToClipboard() {
  const url = document.getElementById('nfc-url-display').textContent;
  navigator.clipboard.writeText(url).then(() => {
    const btn = document.querySelector('.btn-copy-nfc');
    if (btn) {
      btn.innerHTML = '<i class="fas fa-check"></i>';
      btn.style.color = 'var(--teal)';
      setTimeout(() => {
        btn.innerHTML = '<i class="fas fa-copy"></i>';
        btn.style.color = '';
      }, 2000);
    }
  });
}


/* ─── Stocker la fiche en ligne (Firebase) → renvoie code 6 chiffres ─── */
async function storeFicheOnline(ficheData) {
  if (!window.FIREBASE_URL) return null;
  const code    = String(Math.floor(100000 + Math.random() * 900000));
  const compact = _compactFiche(ficheData);
  try {
    const res = await fetch(`${window.FIREBASE_URL}/fiches/${code}.json`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ data: compact, ts: Date.now() }),
    });
    return res.ok ? code : null;
  } catch {
    return null;
  }
}


/* ─── Récupérer une fiche par code (Firebase, expiration 30 min) ─── */
async function fetchFicheByCode(code) {
  if (!window.FIREBASE_URL) return null;
  try {
    const res = await fetch(`${window.FIREBASE_URL}/fiches/${code}.json`);
    if (!res.ok) return null;
    const obj = await res.json();
    if (!obj || !obj.data) return null;
    if (Date.now() - obj.ts > 30 * 60 * 1000) return null;
    return _expandFiche(obj.data);
  } catch {
    return null;
  }
}


/* ─── Ouvrir la modale NFC (génération automatique) ─── */
async function openNfcModal() {
  if (!App.ficheReady) return;

  // Réinitialiser l'état de la modale
  document.getElementById('nfc-loading').classList.remove('hidden');
  document.getElementById('nfc-options').classList.add('hidden');
  document.getElementById('nfc-option-direct').classList.add('hidden');
  document.getElementById('nfc-code-hint').classList.add('hidden');
  document.getElementById('nfc-code-error').classList.add('hidden');
  document.getElementById('nfc-code-display').textContent = '— — — — — —';
  openModal('modal-nfc');

  // Générer l'URL NFC (utilisée par Web NFC direct et en fallback)
  const url = generateNfcUrl(App.ficheData);
  document.getElementById('nfc-url-display').textContent = url;

  // Afficher l'option Android si Web NFC disponible
  if ('NDEFReader' in window) {
    document.getElementById('nfc-option-direct').classList.remove('hidden');
  }

  // Générer et stocker le code borne
  const code = await storeFicheOnline(App.ficheData);

  document.getElementById('nfc-loading').classList.add('hidden');
  document.getElementById('nfc-options').classList.remove('hidden');

  if (code) {
    document.getElementById('nfc-code-display').textContent = code.slice(0, 3) + ' ' + code.slice(3);
    document.getElementById('nfc-code-hint').classList.remove('hidden');
  } else {
    document.getElementById('nfc-code-error').classList.remove('hidden');
  }
}


/* ─── Écriture Web NFC direct (Android Chrome uniquement) ─── */
async function writeNfcDirect() {
  const url = document.getElementById('nfc-url-display').textContent;
  if (!url || !('NDEFReader' in window)) return;

  const btn = document.getElementById('btn-write-direct');
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Approchez la puce…';
  btn.disabled  = true;

  try {
    const ndef = new NDEFReader();
    await ndef.write({ records: [{ recordType: 'url', data: url }] });
    btn.innerHTML        = '<i class="fas fa-check"></i> Puce encodée !';
    btn.style.background = 'var(--teal-mid)';
  } catch (err) {
    btn.innerHTML        = '<i class="fas fa-times"></i> ' + err.message;
    btn.style.background = 'var(--red)';
    btn.disabled         = false;
  }
}


/* ══════════════════════════════════════════
   MODE KIOSQUE — Borne d'encodage NFC
   Activé par ?kiosk dans l'URL
══════════════════════════════════════════ */

function initKioskMode() {
  if (!new URLSearchParams(location.search).has('kiosk')) return;
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('kiosk-mode').classList.remove('hidden');
  const first = document.querySelector('.kiosk-digit');
  if (first) setTimeout(() => first.focus(), 200);
}

/* Navigation clavier entre les chiffres */
function kioskDigitInput(el) {
  el.value = el.value.replace(/\D/, '');
  if (!el.value) return;
  const next = el.nextElementSibling;
  if (next && next.classList.contains('kiosk-digit')) next.focus();
  else if (next && next.classList.contains('kiosk-sep')) {
    const afterSep = next.nextElementSibling;
    if (afterSep && afterSep.classList.contains('kiosk-digit')) afterSep.focus();
  }
}

function kioskDigitKey(e, el) {
  if (e.key !== 'Backspace' || el.value) return;
  const prev = el.previousElementSibling;
  if (prev && prev.classList.contains('kiosk-sep')) {
    const beforeSep = prev.previousElementSibling;
    if (beforeSep) { beforeSep.focus(); beforeSep.value = ''; }
  } else if (prev && prev.classList.contains('kiosk-digit')) {
    prev.focus(); prev.value = '';
  }
}

function _getKioskCode() {
  return [...document.querySelectorAll('.kiosk-digit')].map(d => d.value).join('');
}

async function submitKioskCode() {
  const code = _getKioskCode();
  if (code.length !== 6) {
    document.querySelectorAll('.kiosk-digit').forEach(d => d.classList.add('kiosk-digit-error'));
    setTimeout(() => document.querySelectorAll('.kiosk-digit').forEach(d => d.classList.remove('kiosk-digit-error')), 600);
    return;
  }

  const btn = document.getElementById('kiosk-submit-btn');
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Recherche…';
  btn.disabled  = true;

  const ficheData = await fetchFicheByCode(code);

  if (!ficheData) {
    btn.innerHTML = '<i class="fas fa-search"></i> Charger ma fiche';
    btn.disabled  = false;
    _showKioskStatus('error');
    return;
  }

  _showKioskStatus('write', ficheData);
}

function _showKioskStatus(state, ficheData) {
  const section = document.getElementById('kiosk-input-section');
  const status  = document.getElementById('kiosk-status');

  if (state === 'error') {
    status.classList.remove('hidden');
    status.innerHTML = `
      <div class="kiosk-st-icon kiosk-st-error"><i class="fas fa-times-circle"></i></div>
      <div class="kiosk-st-title">Code introuvable ou expiré</div>
      <div class="kiosk-st-sub">Vérifiez le code ou générez-en un nouveau depuis votre téléphone</div>
    `;
    setTimeout(() => {
      status.classList.add('hidden');
      status.innerHTML = '';
      document.getElementById('kiosk-submit-btn').innerHTML = '<i class="fas fa-search"></i> Charger ma fiche';
      document.getElementById('kiosk-submit-btn').disabled  = false;
    }, 3000);
    return;
  }

  if (state === 'write') {
    section.classList.add('hidden');
    status.classList.remove('hidden');
    const url = generateNfcUrl(ficheData);

    if ('NDEFReader' in window) {
      status.innerHTML = `
        <div class="kiosk-st-icon kiosk-st-nfc"><i class="fas fa-wifi fa-rotate-90"></i></div>
        <div class="kiosk-st-title">Approchez la puce NFC</div>
        <div class="kiosk-st-sub">Posez votre puce ou bracelet sur le lecteur</div>
        <div id="kiosk-write-result"></div>
      `;
      _kioskWriteNfc(url);
    } else {
      // Kiosk PC + ACR122U → URL à copier dans NFC Tools
      const safe = url.replace(/'/g, "\\'");
      status.innerHTML = `
        <div class="kiosk-st-icon kiosk-st-ok"><i class="fas fa-check-circle"></i></div>
        <div class="kiosk-st-title">Fiche chargée</div>
        <div class="kiosk-st-sub">Copiez ce lien dans NFC Tools, puis posez la puce sur l'ACR122U</div>
        <div class="kiosk-url-box">
          <span class="kiosk-url-text">${url}</span>
          <button class="btn-copy-nfc" onclick="navigator.clipboard.writeText('${safe}').then(()=>this.innerHTML='<i class=\\'fas fa-check\\'></i>')">
            <i class="fas fa-copy"></i>
          </button>
        </div>
      `;
    }
  }
}

async function _kioskWriteNfc(url) {
  const result = document.getElementById('kiosk-write-result');
  try {
    const ndef = new NDEFReader();
    await ndef.write({ records: [{ recordType: 'url', data: url }] });
    if (result) result.innerHTML = `<div class="kiosk-write-success"><i class="fas fa-check-circle"></i> Puce encodée avec succès !</div>`;
    setTimeout(kioskReset, 4000);
  } catch (err) {
    if (result) result.innerHTML = `<div class="kiosk-write-error"><i class="fas fa-times-circle"></i> Erreur : ${err.message}</div>`;
  }
}

function kioskReset() {
  document.getElementById('kiosk-input-section').classList.remove('hidden');
  document.getElementById('kiosk-status').classList.add('hidden');
  document.getElementById('kiosk-status').innerHTML = '';
  document.getElementById('kiosk-submit-btn').innerHTML = '<i class="fas fa-search"></i> Charger ma fiche';
  document.getElementById('kiosk-submit-btn').disabled  = false;
  document.querySelectorAll('.kiosk-digit').forEach(d => d.value = '');
  const first = document.querySelector('.kiosk-digit');
  if (first) first.focus();
}


/* ─── Vérification de la route NFC au chargement ─── */
function checkNfcRoute() {
  initKioskMode();

  const hash = location.hash;
  if (!hash.startsWith('#nfc/')) return;
  const b64  = hash.slice(5);
  if (!b64)  return;
  const data = decodeNfcData(b64);
  if (!data) return;

  const login  = document.getElementById('login-screen');
  const viewer = document.getElementById('nfc-viewer');
  if (login)  login.style.display = 'none';
  if (viewer) { viewer.classList.remove('hidden'); viewer.style.display = 'flex'; }

  const fiche = document.getElementById('nfc-fiche-content');
  if (fiche) fiche.classList.remove('hidden');
  renderNfcFiche(data);
}


/* ─── Rendu fiche dans le viewer NFC ─── */
function renderNfcFiche(d) {
  const evaNum = parseInt(d.intensite || '0');
  const evaCls = evaNum >= 7 ? 'danger' : evaNum >= 4 ? 'warn' : 'ok';

  const row = (lbl, val) => val
    ? `<div class="nvf-row"><span class="nvf-lbl">${lbl}</span><span class="nvf-val">${val}</span></div>`
    : '';

  const allergieHtml = (d.allergies && d.allergies !== 'non')
    ? `<div class="nvf-row nvf-allergy"><span class="nvf-lbl"><i class="fas fa-exclamation-triangle"></i> Allergies</span><span class="nvf-val nfc-red">${d.allergies}</span></div>`
    : `<div class="nvf-row"><span class="nvf-lbl">Allergies</span><span class="nvf-val nfc-green"><i class="fas fa-check"></i> Aucune connue</span></div>`;

  document.getElementById('nfc-fiche-content').innerHTML = `
    <div class="nvf-identity">
      <div class="nvf-avatar"><i class="fas fa-user-circle"></i></div>
      <div>
        <div class="nvf-name">${d.prenom || ''} ${d.nom || ''}</div>
        <div class="nvf-age">${d.age ? d.age + ' ans' : ''} ${d.adresse ? '· ' + d.adresse : ''}</div>
      </div>
    </div>

    <div class="nvf-section">
      <div class="nvf-sec-title"><i class="fas fa-stethoscope"></i> Motif &amp; Symptômes</div>
      ${row('Motif', d.motif)}
      ${row('Symptômes', d.symptomes)}
      ${row('Début', d.temporalite)}
      ${row('Localisation', d.localisation)}
    </div>

    ${d.intensite ? `
    <div class="nvf-eva eva-${evaCls}">
      <span class="nvf-eva-num">${d.intensite}</span><span class="nvf-eva-label">/10 — EVA</span>
    </div>` : ''}

    <div class="nvf-section">
      <div class="nvf-sec-title"><i class="fas fa-history"></i> Antécédents &amp; Traitements</div>
      ${row('Antécédents', d.antecedents)}
      ${allergieHtml}
      ${row('Traitements', d.traitements)}
    </div>

    ${(d.hygiene || d.impact) ? `
    <div class="nvf-section">
      <div class="nvf-sec-title"><i class="fas fa-heartbeat"></i> Mode de vie</div>
      ${row('Hygiène de vie', d.hygiene)}
      ${row('Impact quotidien', d.impact)}
    </div>` : ''}

    <div class="nvf-footer">
      <i class="fas fa-robot"></i> Généré par Alice · MedFlow · CHI Robert Ballanger
    </div>
  `;
}


/* ─── Init au chargement ─── */
document.addEventListener('DOMContentLoaded', checkNfcRoute);
