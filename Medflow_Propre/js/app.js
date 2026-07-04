/* ══════════════════════════════════════════
   APP — État global, navigation, login
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */

/* ─── État global ─── */
window.App = {
  lang:         'fr',
  langName:     'Français',
  langFlag:     '🇫🇷',
  langLocale:   'fr-FR',
  ficheData:    {},
  msgHist:      [],
  started:      false,
  ficheReady:   false,
  currentStep:  0,
  mode:         'patient',
};

/* ─── Config navigation par mode ─── */
const MOBILE_NAV_CONFIGS = {
  patient: [
    { tab: 'tab-alice',         icon: 'fa-robot',            label: 'Alice'   },
    { tab: 'tab-fiche',         icon: 'fa-file-medical-alt', label: 'Fiche'   },
    { tab: 'tab-rdv',           icon: 'fa-calendar-alt',     label: 'Agenda'  },
    { tab: 'tab-docs',          icon: 'fa-folder-open',      label: 'Docs'    },
    { tab: 'tab-trad',          icon: 'fa-language',         label: 'Trad.'   },
  ],
  pro: [
    { tab: 'tab-pro-dashboard', icon: 'fa-chart-line',       label: 'Tableau' },
    { tab: 'tab-pro-queue',     icon: 'fa-users',            label: 'Patients'},
    { tab: 'tab-rdv',           icon: 'fa-calendar-alt',     label: 'Agenda'  },
    { tab: 'tab-pro-notes',     icon: 'fa-notes-medical',    label: 'Notes'   },
    { tab: 'tab-trad',          icon: 'fa-language',         label: 'Trad.'   },
  ],
};


/* ─── Login ─── */
function doLogin() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').classList.remove('hidden');

  updateHeaderDate();
  buildProgressBar();

  // setMode initialise la vue et démarre Alice si besoin
  setMode(App.mode);
}


/* ─── Navigation entre onglets ─── */
function openTab(tabId, navEl) {
  document.querySelectorAll('.tab-panel').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.mbn-item').forEach(n => n.classList.remove('active'));

  const panel = document.getElementById(tabId);
  if (panel) panel.classList.add('active');

  // Sync les deux navs par data-tab
  document.querySelectorAll(`[data-tab="${tabId}"]`).forEach(n => n.classList.add('active'));

  const labels = {
    'tab-alice': ['Alice',        'Pré-consultation IA'],
    'tab-fiche': ['Ma Fiche',     'Fiche de pré-consultation'],
    'tab-rdv':   ['Rendez-vous',  'Planning du jour'],
    'tab-docs':  ['Documents',    'Ordonnances · Résultats · Factures'],
    'tab-trad':  ['Traducteur',   'Communication médicale multilingue'],
  };

  const [section, sub] = labels[tabId] || ['—', ''];
  document.getElementById('hdr-section').textContent    = section;
  document.getElementById('hdr-subsection').textContent = sub;

  closeSidebar();
}


/* ─── Sidebar mobile ─── */
function toggleSidebar() {
  const sidebar = document.querySelector('.sidebar');
  sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
}

function openSidebar() {
  document.querySelector('.sidebar').classList.add('open');
  const overlay = document.getElementById('sidebar-overlay');
  if (overlay) overlay.classList.add('active');
}

function closeSidebar() {
  document.querySelector('.sidebar').classList.remove('open');
  const overlay = document.getElementById('sidebar-overlay');
  if (overlay) overlay.classList.remove('active');
}


/* ─── Toggle de mode (login) ─── */
function selectMode(mode) {
  App.mode = mode;
  document.querySelectorAll('.lmt-btn').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById(`lmt-${mode}`);
  if (btn) btn.classList.add('active');
}


/* ─── Changement de mode dans l'app ─── */
function setMode(mode) {
  App.mode = mode;

  // Sidebar nav groups
  const navPatient = document.getElementById('nav-patient');
  const navPro     = document.getElementById('nav-pro');
  if (navPatient) navPatient.style.display = mode === 'patient' ? '' : 'none';
  if (navPro)     navPro.style.display     = mode === 'pro'     ? '' : 'none';

  // Header toggle
  document.querySelectorAll('.mpt-btn').forEach(b => b.classList.remove('active'));
  const hBtn = document.getElementById(`mpt-${mode}`);
  if (hBtn) hBtn.classList.add('active');

  // Login toggle
  document.querySelectorAll('.lmt-btn').forEach(b => b.classList.remove('active'));
  const lBtn = document.getElementById(`lmt-${mode}`);
  if (lBtn) lBtn.classList.add('active');

  // Sidebar badge
  const smbIcon = document.getElementById('smb-icon');
  const smbText = document.getElementById('smb-text');
  const smbBadge = document.getElementById('sidebar-mode-badge');
  if (smbIcon) smbIcon.className = mode === 'pro' ? 'fas fa-stethoscope' : 'fas fa-user';
  if (smbText) smbText.textContent = mode === 'pro' ? 'Mode Professionnel' : 'Mode Patient';
  if (smbBadge) smbBadge.className = `sidebar-mode-badge mode-${mode}`;

  // Date du dashboard pro
  const proDate = document.getElementById('pro-date-display');
  if (proDate) proDate.textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Mobile bottom nav
  _updateMobileNav(mode);

  // Default tab
  const defaultTab = mode === 'pro' ? 'tab-pro-dashboard' : 'tab-alice';
  openTab(defaultTab);

  // Démarrer Alice si on revient en mode patient et qu'elle n'a pas encore commencé
  if (mode === 'patient' && !App.started && typeof addAliceBubble === 'function') {
    setTimeout(() => {
      App.msgHist = [{ role: 'system', content: buildSystemPrompt(App.lang) }];
      const intro = "Bonjour ! Je suis Alice. Je prépare votre dossier pour le médecin. Quel est votre prénom ?";
      addAliceBubble(intro);
      App.msgHist.push({ role: 'assistant', content: intro });
      App.started = true;
      updateProgress(0);
    }, 300);
  }

  // Populate pro views if fiche ready
  if (mode === 'pro' && App.ficheReady) {
    updateProViews();
  }
}

function _updateMobileNav(mode) {
  const nav = document.getElementById('mobile-bottom-nav');
  if (!nav) return;
  const items = MOBILE_NAV_CONFIGS[mode] || MOBILE_NAV_CONFIGS.patient;
  const children = nav.querySelectorAll('.mbn-item');
  items.forEach((cfg, i) => {
    if (!children[i]) return;
    children[i].dataset.tab = cfg.tab;
    children[i].onclick = () => openTab(cfg.tab);
    children[i].querySelector('i').className = `fas ${cfg.icon}`;
    children[i].querySelector('span').textContent = cfg.label;
    children[i].classList.remove('active');
  });
  if (children[0]) children[0].classList.add('active');
}


/* ─── Animation compteur chiffres ─── */
function _animateCount(el, target, duration = 700) {
  if (!el) return;
  const start = performance.now();
  (function step(now) {
    const t = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(ease * target);
    if (t < 1) requestAnimationFrame(step);
  })(start);
}


/* ─── Mise à jour des vues pro avec les données Alice ─── */
function updateProViews() {
  if (!App.ficheReady || !App.ficheData) return;
  const d = App.ficheData;
  const name    = `${d.nom || ''} ${d.prenom || ''}`.trim() || 'Patient';
  const nameRev = `${d.nom || ''}, ${d.prenom || ''}`.trim() || 'Patient';
  const motif   = d.motif || 'Non renseigné';
  const eva     = d.intensite || '—';
  const evaNum  = parseInt(eva);
  const evaCls  = evaNum >= 7 ? 'danger' : evaNum >= 4 ? 'warn' : 'ok';

  // Stat counter animé
  const countEl = document.getElementById('alice-fiche-count');
  if (countEl) _animateCount(countEl, 1);

  // Dashboard fiche list
  const listEl  = document.getElementById('pro-fiche-list');
  const badgeEl = document.getElementById('pro-fiche-badge');
  if (listEl) {
    listEl.innerHTML = `
      <div class="pfc-card">
        <div class="pfc-left">
          <div class="pfc-avatar"><i class="fas fa-user-circle"></i></div>
          <div class="pfc-info">
            <div class="pfc-name">${name}</div>
            <div class="pfc-meta">${d.age ? d.age + ' ans · ' : ''}Fiche reçue à l'instant</div>
            <div class="pfc-motif">${motif}</div>
          </div>
        </div>
        <div class="pfc-right">
          <div class="pfc-eva eva-${evaCls}">EVA ${eva}</div>
          <span class="alice-tag"><i class="fas fa-robot"></i> Alice</span>
          <button class="btn-primary pfc-btn" onclick="openTab('tab-pro-notes')">
            <i class="fas fa-notes-medical"></i> Consulter
          </button>
        </div>
      </div>`;
    if (badgeEl) badgeEl.classList.remove('hidden');
  }

  // Queue dynamic slot
  const queueEl = document.getElementById('queue-dynamic');
  if (queueEl) {
    queueEl.innerHTML = `
      <div class="queue-card queue-alice">
        <div class="qc-status-dot waiting-dot"></div>
        <div class="qc-avatar"><i class="fas fa-user-circle"></i></div>
        <div class="qc-info">
          <div class="qc-name">${nameRev}</div>
          <div class="qc-meta">${d.age ? d.age + ' ans · ' : ''}Fiche Alice · À l'instant</div>
          <div class="qc-motif">${motif}</div>
        </div>
        <div class="qc-eva-badge eva-${evaCls}">EVA ${eva}</div>
        <span class="alice-tag"><i class="fas fa-robot"></i></span>
        <button class="btn-primary qc-consult-btn" onclick="openTab('tab-pro-notes')">
          <i class="fas fa-stethoscope"></i> Consulter
        </button>
      </div>`;
    const navTag = document.getElementById('nav-queue-tag');
    if (navTag) navTag.style.display = '';
  }

  // Notes reference panel
  const refEmpty   = document.getElementById('notes-ref-empty');
  const refContent = document.getElementById('notes-ref-content');
  if (refEmpty)   refEmpty.classList.add('hidden');
  if (refContent) {
    refContent.classList.remove('hidden');
    refContent.innerHTML = `
      <div class="nrc-header">
        <i class="fas fa-robot"></i> Fiche Alice
        <span class="nrc-name">${name}</span>
      </div>
      <div class="nrc-fields">
        ${d.age        ? `<div class="nrc-row"><span class="nrc-lbl">Âge</span><span class="nrc-val">${d.age} ans</span></div>` : ''}
        ${d.motif      ? `<div class="nrc-row"><span class="nrc-lbl">Motif</span><span class="nrc-val">${d.motif}</span></div>` : ''}
        ${d.symptomes  ? `<div class="nrc-row"><span class="nrc-lbl">Symptômes</span><span class="nrc-val">${d.symptomes}</span></div>` : ''}
        ${d.intensite  ? `<div class="nrc-row"><span class="nrc-lbl">EVA</span><span class="nrc-val nrc-eva eva-${evaCls}">${d.intensite}/10</span></div>` : ''}
        ${d.localisation? `<div class="nrc-row"><span class="nrc-lbl">Localisation</span><span class="nrc-val">${d.localisation}</span></div>` : ''}
        ${d.antecedents? `<div class="nrc-row"><span class="nrc-lbl">Antécédents</span><span class="nrc-val">${d.antecedents}</span></div>` : ''}
        ${d.allergies  ? `<div class="nrc-row"><span class="nrc-lbl">Allergies</span><span class="nrc-val nrc-allergy">${d.allergies}</span></div>` : ''}
        ${d.traitements? `<div class="nrc-row"><span class="nrc-lbl">Traitements</span><span class="nrc-val">${d.traitements}</span></div>` : ''}
      </div>
    `;
  }
}


/* ─── Barre de progression Alice ─── */
function buildProgressBar() {
  const track = document.getElementById('ap-track');
  if (!track) return;
  track.innerHTML = '';
  for (let i = 0; i < 14; i++) {
    const seg = document.createElement('div');
    seg.className = 'ap-seg';
    seg.id = 'ap-seg-' + i;
    track.appendChild(seg);
  }
}

function updateProgress(step) {
  for (let i = 0; i < 14; i++) {
    const seg = document.getElementById('ap-seg-' + i);
    if (!seg) continue;
    seg.className = 'ap-seg';
    if (i < step)  seg.classList.add('done');
    else if (i === step) seg.classList.add('current');
  }

  const label = step >= 14
    ? '✅ Fiche complète'
    : `${STEP_PARTS[step]} · ${STEP_LABELS[step]}`;

  document.getElementById('ap-label').textContent  = label;
  document.getElementById('ap-count').textContent  = `${Math.min(step, 14)} / 14`;
  document.getElementById('nav-alice-tag').textContent = `${Math.min(step, 14)} / 14`;
}


/* ─── Langue ─── */
function setLang(code, flag, name, locale) {
  App.lang      = code;
  App.langFlag  = flag;
  App.langName  = name;
  App.langLocale = locale;

  // Mise à jour header
  const hdrFlag = document.getElementById('hdr-flag');
  const hdrName = document.getElementById('hdr-lang-name');
  if (hdrFlag) hdrFlag.textContent = flag;
  if (hdrName) hdrName.textContent = name;

  // Mise à jour login si visible
  document.querySelectorAll('.lang-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === code);
  });

  // Mise à jour modale
  document.querySelectorAll('.lm-row').forEach(row => row.classList.remove('sel'));
  const activeRow = document.getElementById('lm-' + code);
  if (activeRow) activeRow.classList.add('sel');

  closeModal('modal-lang');
}


/* ─── Date dans le header ─── */
function updateHeaderDate() {
  const now = new Date();
  const opts = { weekday: 'long', day: 'numeric', month: 'long' };
  const dateStr = now.toLocaleDateString('fr-FR', opts);
  const el = document.getElementById('hdr-date');
  if (el) el.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
}


/* ─── Modales ─── */
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

// Fermeture avec Échap
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
  }
});


/* ─── Mise à jour fiche patient dans la sidebar ─── */
function updateSidebarPatient(prenom, nom) {
  if (!prenom && !nom) return;
  const card = document.getElementById('sidebar-patient');
  const name = document.getElementById('spc-name');
  if (card) card.style.display = 'flex';
  if (name) name.textContent = `${prenom || ''} ${nom || ''}`.trim();
}
