/* ══════════════════════════════════════════
   VOICE NOTES — Dictée médicale IA
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */

/* ─── État interne ─── */
let _vRec      = null;   // instance SpeechRecognition
let _vFinal    = '';     // texte confirmé
let _vInterim  = '';     // texte en cours de reconnaissance
let _vTimer    = null;   // setInterval du chrono
let _vSecs     = 0;
let _vState    = 'idle'; // idle | recording | processing


/* ──────────────────────────────────────────
   API PUBLIQUE
────────────────────────────────────────── */

async function startVoiceNote() {
  if (_vState !== 'idle') return;

  /* Vérifier support navigateur */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    _voiceError('Dictée non supportée — utilisez Chrome ou Edge');
    return;
  }

  /* Permission microphone */
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(t => t.stop()); // libérer immédiatement
  } catch {
    _voiceError('Accès au microphone refusé — vérifiez les permissions');
    return;
  }

  /* Init état */
  _vFinal   = '';
  _vInterim = '';
  _vSecs    = 0;
  _vState   = 'recording';

  _showPanel();
  _startTimer();
  _setupRecognition(SR);
  _vRec.start();

  const btn = document.getElementById('voice-start-btn');
  if (btn) { btn.classList.add('active'); btn.disabled = true; }
}

async function stopVoiceNote() {
  if (_vState !== 'recording') return;
  _vState = 'processing';

  /* Stopper la reconnaissance */
  if (_vRec) {
    _vRec.onend = null; // empêcher relance automatique
    _vRec.stop();
    _vRec = null;
  }
  _stopTimer();

  const raw = (_vFinal + _vInterim).trim();

  if (!raw) {
    _hidePanel();
    _resetBtn();
    _vState = 'idle';
    return;
  }

  _setPanelProcessing();

  let structured;
  try {
    structured = await _callMistral(raw);
  } catch {
    structured = raw; // fallback : transcript brut
  }

  _insertNote(structured);
  _hidePanel();
  _resetBtn();
  _vState = 'idle';
}


/* ──────────────────────────────────────────
   RECONNAISSANCE VOCALE
────────────────────────────────────────── */

function _setupRecognition(SR) {
  _vRec = new SR();
  _vRec.lang             = 'fr-FR';
  _vRec.continuous       = true;
  _vRec.interimResults   = true;
  _vRec.maxAlternatives  = 1;

  _vRec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) _vFinal += t + ' ';
      else interim = t;
    }
    _vInterim = interim;
    _renderTranscript();
  };

  _vRec.onerror = e => {
    if (e.error === 'no-speech') return; // silence normal
    _voiceError(`Erreur microphone : ${e.error}`);
    _stopTimer();
    _resetBtn();
    _vState = 'idle';
  };

  /* Chrome coupe automatiquement après ~60s → relance si toujours actif */
  _vRec.onend = () => {
    if (_vState === 'recording') _vRec.start();
  };
}


/* ──────────────────────────────────────────
   APPEL MISTRAL — structuration médicale
────────────────────────────────────────── */

async function _callMistral(transcript) {
  const prompt =
`Tu es un assistant médical au CHI Robert Ballanger (service des urgences, Aulnay-sous-Bois).
Le médecin vient de dicter une note clinique à voix haute.

TRANSCRIPTION BRUTE (style oral, hésitations possibles) :
"${transcript}"

Reformule cette note en compte-rendu médical structuré et professionnel en français médical concis.
Instructions :
- Supprime les hésitations, répétitions et tournures orales
- Utilise la terminologie médicale standard française
- Ajoute des titres courts si plusieurs points distincts (ex : Examen clinique / Diagnostic suspecté / Conduite à tenir)
- Sois précis et concis — pas de formules d'introduction ni de commentaire
- Réponds UNIQUEMENT avec la note reformulée`;

  const res = await fetch(MISTRAL_ENDPOINT, {
    method:  'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${MISTRAL_API_KEY}`,
    },
    body: JSON.stringify({
      model:       MISTRAL_MODEL,
      messages:    [{ role: 'user', content: prompt }],
      max_tokens:  450,
      temperature: 0.15,
    }),
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() ?? transcript;
}


/* ──────────────────────────────────────────
   INSERTION DANS LE TEXTAREA
────────────────────────────────────────── */

function _insertNote(text) {
  const ta = document.getElementById('notes-textarea');
  if (!ta) return;

  const ts    = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const block = (ta.value.trim() ? '\n\n' : '') + `── Note vocale ${ts} ──\n${text}`;
  ta.value   += block;
  ta.scrollTop = ta.scrollHeight;

  /* Flash visuel confirmation */
  ta.classList.add('voice-inserted');
  setTimeout(() => ta.classList.remove('voice-inserted'), 700);
}


/* ──────────────────────────────────────────
   UI — Panel d'enregistrement
────────────────────────────────────────── */

function _showPanel() {
  const p = document.getElementById('voice-panel');
  if (p) p.classList.remove('hidden');
  _renderTranscript();

  /* Reset label et bouton stop */
  const lbl = document.getElementById('voice-rec-label');
  const btn = document.getElementById('voice-stop-btn');
  if (lbl) lbl.textContent = 'Enregistrement en cours';
  if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-wand-magic-sparkles"></i> Structurer'; }
}

function _hidePanel() {
  const p = document.getElementById('voice-panel');
  if (p) p.classList.add('hidden');
}

function _setPanelProcessing() {
  const lbl = document.getElementById('voice-rec-label');
  const btn = document.getElementById('voice-stop-btn');
  const dot = document.getElementById('voice-rec-dot');
  if (lbl) lbl.textContent = 'Alice structure vos notes…';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>'; }
  if (dot) dot.classList.add('processing');
}

function _renderTranscript() {
  const el = document.getElementById('voice-transcript');
  if (!el) return;
  const total = _vFinal + _vInterim;
  if (!total.trim()) {
    el.innerHTML = '<span class="vt-placeholder">Parlez maintenant…</span>';
  } else {
    el.innerHTML =
      `<span class="vt-final">${_esc(_vFinal)}</span>` +
      `<span class="vt-interim">${_esc(_vInterim)}</span>`;
  }
}

function _voiceError(msg) {
  const p  = document.getElementById('voice-panel');
  const el = document.getElementById('voice-transcript');
  if (p)  p.classList.remove('hidden');
  if (el) el.innerHTML = `<span class="vt-error"><i class="fas fa-circle-exclamation"></i> ${msg}</span>`;
  _hidePanel_delayed(4000);
}

function _hidePanel_delayed(ms) {
  setTimeout(() => { _hidePanel(); _resetBtn(); _vState = 'idle'; }, ms);
}

function _resetBtn() {
  const btn = document.getElementById('voice-start-btn');
  if (btn) { btn.classList.remove('active'); btn.disabled = false; }
}

function _startTimer() {
  _vTimer = setInterval(() => {
    _vSecs++;
    const m   = Math.floor(_vSecs / 60);
    const s   = String(_vSecs % 60).padStart(2, '0');
    const el  = document.getElementById('voice-timer');
    if (el) el.textContent = `${m}:${s}`;
  }, 1000);
}

function _stopTimer() {
  if (_vTimer) { clearInterval(_vTimer); _vTimer = null; }
}

/* Échapper le HTML dans le transcript */
function _esc(t) {
  return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
