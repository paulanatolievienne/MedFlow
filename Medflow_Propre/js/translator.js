/* ══════════════════════════════════════════
   TRANSLATOR — Traduction médicale Mistral
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */

let currentTradLang = 'ar';


/* ─── Initialisation ─── */
document.addEventListener('DOMContentLoaded', () => {
  renderPhrases('douleur');
});


/* ─── Langue cible ─── */
function setTradLang(btn, lang) {
  document.querySelectorAll('.trad-lang-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentTradLang = lang;

  // Mettre à jour le badge de résultat
  const tagEl = document.getElementById('trb-lang');
  if (tagEl) tagEl.textContent = TRAD_LANG_NAMES[lang] || lang;
}


/* ─── Catégorie de phrases rapides ─── */
function switchTradCat(btn, cat) {
  document.querySelectorAll('.trad-cat').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderPhrases(cat);
}


/* ─── Afficher les phrases rapides ─── */
function renderPhrases(cat) {
  const container = document.getElementById('trad-phrases');
  if (!container) return;

  const phrases = QUICK_PHRASES[cat] || [];
  container.innerHTML = phrases.map(p =>
    `<button class="phrase-chip" onclick="setPhrase(this)">${p}</button>`
  ).join('');
}


/* ─── Clic sur une phrase rapide ─── */
function setPhrase(btn) {
  const input = document.getElementById('trad-input');
  if (input) {
    input.value = btn.textContent;
    input.focus();
  }
}


/* ─── Traduction via Mistral ─── */
async function translateText() {
  const src = (document.getElementById('trad-input')?.value || '').trim();
  if (!src) return;

  const emptyEl   = document.getElementById('trad-empty');
  const resultEl  = document.getElementById('trad-result');
  const loadingEl = document.getElementById('trad-loading');
  const outputEl  = document.getElementById('trad-output');

  // Afficher le spinner
  if (emptyEl)   emptyEl.classList.add('hidden');
  if (resultEl)  resultEl.classList.add('hidden');
  if (loadingEl) loadingEl.classList.remove('hidden');

  const langNames = {
    ar: 'arabe', en: 'anglais', tr: 'turc',
    pt: 'portugais', es: 'espagnol', ro: 'roumain',
  };
  const targetName = langNames[currentTradLang] || currentTradLang;

  const prompt = `Tu es un traducteur médical professionnel pour l'hôpital CHI Robert Ballanger.
Traduis le texte suivant en ${targetName}. Réponds UNIQUEMENT avec la traduction, sans explication ni commentaire.

Texte : "${src}"`;

  try {
    const res = await fetch(MISTRAL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${MISTRAL_API_KEY}`,
      },
      body: JSON.stringify({
        model:       MISTRAL_MODEL,
        messages:    [{ role: 'user', content: prompt }],
        max_tokens:  300,
        temperature: 0.1,
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data       = await res.json();
    const translated = data.choices[0].message.content.trim();

    if (loadingEl) loadingEl.classList.add('hidden');
    if (resultEl)  resultEl.classList.remove('hidden');

    if (outputEl) {
      outputEl.textContent = translated;
      // Activer le sens RTL pour l'arabe
      outputEl.dir = currentTradLang === 'ar' ? 'rtl' : 'ltr';
    }

    // Mettre à jour le badge de langue
    const tagEl = document.getElementById('trb-lang');
    if (tagEl) tagEl.textContent = TRAD_LANG_NAMES[currentTradLang] || currentTradLang;

  } catch (err) {
    console.error('Erreur traduction:', err);
    if (loadingEl) loadingEl.classList.add('hidden');
    if (resultEl)  resultEl.classList.remove('hidden');
    if (outputEl) {
      outputEl.textContent = 'Erreur de traduction. Vérifiez votre clé API Mistral.';
      outputEl.dir = 'ltr';
    }
  }
}


/* ─── Copier la traduction ─── */
function copyTranslation() {
  const text = document.getElementById('trad-output')?.textContent || '';
  if (!text) return;

  navigator.clipboard.writeText(text).then(() => {
    const btn = document.querySelector('.btn-copy');
    if (!btn) return;
    const orig = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-check"></i> Copié !';
    btn.style.color = 'var(--teal)';
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.style.color = '';
    }, 2000);
  });
}
