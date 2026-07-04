/* ══════════════════════════════════════════
   ALICE — Chat + API Mistral + Aperçu live
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */


/* ─── Ajouter bulle Alice ─── */
function addAliceBubble(text, isUrgent = false) {
  const box   = document.getElementById('chat-messages');
  const dots  = document.getElementById('typing-dots');
  if (!box) return;

  const wrap = document.createElement('div');
  wrap.className = 'msg-wrap alice';

  const row = document.createElement('div');
  row.className = 'alice-row';

  const av = document.createElement('div');
  av.className = 'alice-av';
  av.innerHTML = '<i class="fas fa-heartbeat"></i>';

  const content = document.createElement('div');
  content.className = 'alice-content';

  const sender = document.createElement('div');
  sender.className = 'msg-sender';
  sender.textContent = 'Alice';

  const bubble = document.createElement('div');
  bubble.className = `msg-bubble alice${isUrgent ? ' urgent' : ''}`;

  content.appendChild(sender);
  content.appendChild(bubble);
  row.appendChild(av);
  row.appendChild(content);
  wrap.appendChild(row);
  box.insertBefore(wrap, dots);
  box.scrollTop = box.scrollHeight;

  // Effet machine à écrire
  let i = 0;
  (function type() {
    if (i < text.length) {
      bubble.textContent += text[i++];
      box.scrollTop = box.scrollHeight;
      setTimeout(type, 11 + Math.random() * 12);
    }
  })();
}


/* ─── Ajouter bulle utilisateur ─── */
function addUserBubble(text) {
  const box  = document.getElementById('chat-messages');
  const dots = document.getElementById('typing-dots');
  if (!box) return;

  const wrap = document.createElement('div');
  wrap.className = 'msg-wrap user';

  const sender = document.createElement('div');
  sender.className = 'msg-sender';
  sender.textContent = 'Vous';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble user';
  bubble.textContent = text;

  wrap.appendChild(sender);
  wrap.appendChild(bubble);
  box.insertBefore(wrap, dots);
  box.scrollTop = box.scrollHeight;
}


/* ─── Bulle "fiche prête" ─── */
function addFicheReadyBubble() {
  const box  = document.getElementById('chat-messages');
  const dots = document.getElementById('typing-dots');
  if (!box) return;

  const wrap = document.createElement('div');
  wrap.className = 'msg-wrap alice';

  const row = document.createElement('div');
  row.className = 'alice-row';

  const av = document.createElement('div');
  av.className = 'alice-av';
  av.innerHTML = '<i class="fas fa-heartbeat"></i>';

  const content = document.createElement('div');
  content.className = 'alice-content';

  const sender = document.createElement('div');
  sender.className = 'msg-sender';
  sender.textContent = 'Alice';

  const bub = document.createElement('div');
  bub.className = 'msg-bubble alice';
  bub.style.cssText = `
    background: var(--teal-light);
    border-color: #8DDED7;
    border-bottom-left-radius: 5px;
  `;
  bub.innerHTML = `<strong style="color:var(--teal);display:block;margin-bottom:4px">📋 Fiche générée avec succès</strong>
    Consultez l'onglet <b>Ma Fiche</b> pour la version complète ou téléchargez-la en PDF ci-dessous.`;

  content.appendChild(sender);
  content.appendChild(bub);
  row.appendChild(av);
  row.appendChild(content);
  wrap.appendChild(row);
  box.insertBefore(wrap, dots);
  box.scrollTop = box.scrollHeight;
}


/* ─── Mise à jour aperçu live ─── */
function updateLivePreview(step, value) {
  if (step < 0 || step >= STEP_FIELDS.length) return;
  const field = STEP_FIELDS[step];
  const el = document.getElementById('pv-' + field);
  if (!el) return;

  el.textContent = value || '—';
  el.classList.remove('empty');
  el.classList.add('filled');

  // Mise à jour du statut de l'aperçu
  const statusEl = document.getElementById('preview-status');
  const dotEl    = statusEl ? statusEl.querySelector('.psb-dot') : null;
  const textEl   = document.getElementById('psb-text');

  if (dotEl)  { dotEl.className = 'psb-dot active'; }
  if (textEl) { textEl.textContent = `Étape ${step + 1} / 14`; }

  // Mettre à jour la sidebar patient dès qu'on a prénom/nom
  if (field === 'prenom' || field === 'nom') {
    const prenom = field === 'prenom' ? value : (App.ficheData.prenom || '');
    const nom    = field === 'nom'    ? value : (App.ficheData.nom    || '');
    App.ficheData[field] = value;
    updateSidebarPatient(prenom, nom);
  } else {
    App.ficheData[field] = value;
  }
}


/* ─── Détection de recadrage (Alice redemande sans avancer) ─── */
function _isRecadrage(reply) {
  return [
    /pouvez[- ]vous (préciser|répéter|reformuler|clarifier|m'indiquer|me (re)?donner)/i,
    /pourriez[- ]vous/i,
    /je n'ai pas (bien |tout )?compris/i,
    /concentrons[- ]nous/i,
    /je suis une assistante médicale/i,
    /assistante médicale\. pour/i,
    /réponse (hors[- ]sujet|trop vague|floue)/i,
    /c'est (important|nécessaire) (pour votre|de savoir)/i,
  ].some(p => p.test(reply));
}


/* ─── Envoi d'un message ─── */
async function sendMessage() {
  if (!App.started) return;

  const input   = document.getElementById('chat-input');
  const sendBtn = document.getElementById('btn-send');
  const text    = (input.value || '').trim();
  if (!text) return;

  const lastUserText = text;

  addUserBubble(text);
  App.msgHist.push({ role: 'user', content: text });
  input.value = '';
  sendBtn.disabled = true;

  // Afficher l'indicateur de frappe
  const dots = document.getElementById('typing-dots');
  if (dots) dots.classList.remove('hidden');
  const box = document.getElementById('chat-messages');
  if (box) box.scrollTop = box.scrollHeight;

  try {
    const res = await fetch(MISTRAL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${MISTRAL_API_KEY}`,
      },
      body: JSON.stringify({
        model:      MISTRAL_MODEL,
        messages:   App.msgHist,
        max_tokens: 180,
        temperature: 0.3,
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data  = await res.json();
    const reply = data.choices[0].message.content.trim();

    if (dots) dots.classList.add('hidden');

    const isUrgent = /urgence|15|SAMU|saignement|perdu connaissance/i.test(reply);
    addAliceBubble(reply, isUrgent);
    App.msgHist.push({ role: 'assistant', content: reply });

    // Avancer l'étape uniquement si Alice a accepté la réponse (pas de recadrage)
    if (!_isRecadrage(reply) && App.currentStep < 14) {
      updateLivePreview(App.currentStep, lastUserText);
      App.currentStep++;
      updateProgress(App.currentStep);
    }

    // Détecter la fin de la collecte
    if (!App.ficheReady && (
      reply.includes('Fiche terminée') ||
      reply.includes('transmis ces informations') ||
      reply.toLowerCase().includes('télécharger votre fiche')
    )) {
      App.ficheReady = true;
      updateProgress(14);
      setPreviewDone();
      await extractAndBuildFiche();
      if (typeof updateProViews === 'function') updateProViews();
    }

  } catch (err) {
    if (dots) dots.classList.add('hidden');
    console.error('Erreur Mistral:', err);
    addAliceBubble('Désolée, problème de connexion. Vérifiez votre clé API Mistral et réessayez.');
  }

  sendBtn.disabled = false;
  input.focus();
}


/* ─── Marquer l'aperçu comme terminé ─── */
function setPreviewDone() {
  const dotEl  = document.querySelector('#preview-status .psb-dot');
  const textEl = document.getElementById('psb-text');
  if (dotEl)  dotEl.className = 'psb-dot done';
  if (textEl) textEl.textContent = 'Fiche complète';
}


/* ─── Extraction JSON par Mistral ─── */
async function extractAndBuildFiche() {
  const dialogue = App.msgHist
    .filter(m => m.role !== 'system')
    .map(m => `${m.role === 'user' ? 'Patient' : 'Alice'}: ${m.content}`)
    .join('\n');

  try {
    const res = await fetch(MISTRAL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${MISTRAL_API_KEY}`,
      },
      body: JSON.stringify({
        model:       MISTRAL_MODEL,
        messages:    [{ role: 'user', content: EXTRACTION_PROMPT + '\n\n' + dialogue }],
        max_tokens:  600,
        temperature: 0,
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    let jsonStr = data.choices[0].message.content.trim();

    // Nettoyer les balises markdown éventuelles
    jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    App.ficheData = JSON.parse(jsonStr);

  } catch (err) {
    console.warn('Extraction Mistral échouée, fallback:', err);
    fallbackExtract();
  }

  // Mise à jour de l'aperçu live avec les données extraites
  STEP_FIELDS.forEach(field => {
    const val = App.ficheData[field];
    if (val && val !== '') {
      const el = document.getElementById('pv-' + field);
      if (el) {
        el.textContent = val;
        el.classList.remove('empty');
        el.classList.add('filled');
      }
    }
  });

  // Afficher les boutons PDF + fiche complète
  const footer = document.getElementById('preview-footer');
  if (footer) footer.classList.remove('hidden');

  // Mettre à jour la fiche complète dans l'onglet Fiche
  renderFicheFull(App.ficheData);

  // Badge check dans la nav
  const navCheck = document.getElementById('nav-fiche-check');
  if (navCheck) navCheck.classList.remove('hidden');

  // Mettre à jour sidebar patient
  updateSidebarPatient(App.ficheData.prenom, App.ficheData.nom);

  // Bulle "fiche prête"
  addFicheReadyBubble();

  // Bouton PDF dans l'onglet Fiche
  const btnFichePdf = document.getElementById('btn-fiche-pdf');
  if (btnFichePdf) btnFichePdf.classList.remove('hidden');

  // Bouton NFC dans l'onglet Fiche
  const btnFicheNfc = document.getElementById('btn-fiche-nfc');
  if (btnFicheNfc) btnFicheNfc.classList.remove('hidden');
}


/* ─── Extraction de secours ─── */
function fallbackExtract() {
  const userMsgs = App.msgHist.filter(m => m.role === 'user').map(m => m.content);
  App.ficheData = {
    prenom:       userMsgs[0]  || '',
    nom:          userMsgs[1]  || '',
    age:          userMsgs[2]  || '',
    adresse:      userMsgs[3]  || '',
    motif:        userMsgs[4]  || '',
    symptomes:    userMsgs[5]  || '',
    temporalite:  userMsgs[6]  || '',
    intensite:    userMsgs[7]  || '',
    localisation: userMsgs[8]  || '',
    antecedents:  userMsgs[9]  || '',
    allergies:    userMsgs[10] || '',
    traitements:  userMsgs[11] || '',
    hygiene:      userMsgs[12] || '',
    impact:       userMsgs[13] || '',
  };
}
