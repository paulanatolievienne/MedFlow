/* ══════════════════════════════════════════
   FICHE — Rendu complet de la fiche médicale
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */

function renderFicheFull(F) {
  const container = document.getElementById('fiche-container');
  if (!container || !F || Object.keys(F).length === 0) return;

  const now      = new Date();
  const dateStr  = now.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  const timeStr  = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  const val = (key, fallback = 'Non renseigné') =>
    (F[key] && F[key] !== 'non' && F[key] !== 'no' && F[key] !== '')
      ? `<div class="fs-val">${F[key]}</div>`
      : `<div class="fs-val empty">${fallback}</div>`;

  /* ── EVA ── */
  const evaRaw = F.intensite || '';
  const evaMatch = evaRaw.match(/\b([0-9]|10)\b/);
  const evaNum = evaMatch ? parseInt(evaMatch[0]) : null;

  let evaHTML = '';
  if (evaNum !== null) {
    const isOk = evaNum <= 3, isWarn = evaNum <= 6;
    const cls   = isOk ? 'ok' : isWarn ? 'warn' : 'danger';
    const color = isOk ? 'var(--green)' : isWarn ? 'var(--orange)' : 'var(--red)';
    const label = isOk ? 'Légère' : isWarn ? 'Modérée' : 'Sévère';
    const tagBg = isOk ? 'var(--green-light)' : isWarn ? 'var(--orange-light)' : 'var(--red-light)';

    const cells = Array.from({ length: 10 }, (_, i) =>
      `<div class="eva-cell${i < evaNum ? ' filled ' + cls : ''}"></div>`
    ).join('');

    evaHTML = `
      <div class="eva-score" style="color:${color}">${evaNum}<span style="font-size:16px;font-weight:500">/10</span></div>
      <div class="eva-bar">${cells}</div>
      <div class="eva-labels"><span>0</span><span>5</span><span>10</span></div>
      <span class="eva-tag" style="background:${tagBg};color:${color}">${label}</span>`;
  } else {
    evaHTML = evaRaw
      ? `<div class="fs-val">${evaRaw}</div>`
      : `<div class="fs-val empty">Non renseigné</div>`;
  }

  /* ── Allergies ── */
  const allerVal = F.allergies || '';
  const noAllerg = !allerVal || ['non', 'no', 'aucune', 'aucun', 'pas d'].some(k => allerVal.toLowerCase().includes(k));
  const allergHTML = noAllerg
    ? `<div class="no-allergy"><i class="fas fa-check-circle"></i> Aucune allergie connue déclarée</div>`
    : allerVal.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)
        .map(a => `<div class="allergy-item"><i class="fas fa-exclamation-triangle"></i> ${a}</div>`).join('');

  /* ── Traitements ── */
  const traitVal = F.traitements || '';
  const noTrait  = !traitVal || ['non', 'no', 'aucun'].some(k => traitVal.toLowerCase().includes(k));
  const traitHTML = noTrait
    ? `<div class="fs-val empty">Aucun traitement en cours déclaré</div>`
    : traitVal.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)
        .map((m, i) => `<div class="med-item"><div class="med-num">${i + 1}</div>${m}</div>`).join('');

  /* ── Antécédents ── */
  const antecVal = F.antecedents || '';
  const noAntec  = !antecVal || ['non', 'no', 'aucun'].some(k => antecVal.toLowerCase().includes(k));
  const antecHTML = noAntec
    ? `<div class="fs-val empty">Aucun antécédent déclaré</div>`
    : `<div class="fs-val">${antecVal}</div>`;

  /* ── Hygiène ── */
  const hygVal = F.hygiene || '';
  const hygL   = hygVal.toLowerCase();
  const tabac  = hygL.includes('tabac') || hygL.includes('fum')
    ? '🚬 Oui'
    : ['non', 'no', 'jamais', 'ni'].some(k => hygL.includes(k)) ? '✅ Non' : hygVal || '—';
  const alcool = hygL.includes('alcool') || hygL.includes('boi')
    ? '🍷 Oui'
    : ['non', 'no', 'jamais', 'ni'].some(k => hygL.includes(k)) ? '✅ Non' : '—';

  /* ── Impact ── */
  const impactVal = F.impact || '';
  const noImpact  = !impactVal || ['non', 'no'].includes(impactVal.toLowerCase().trim());
  const impactHTML = noImpact
    ? `<div class="fs-val empty">Aucune perturbation déclarée</div>`
    : `<div class="fs-val">${impactVal}</div>`;

  container.innerHTML = `
    <div class="fiche-wrap">
      <div class="fiche-card">

        <!-- En-tête -->
        <div class="fiche-header">
          <div class="fh-top-row">
            <div>
              <div class="fh-hosp">CHI Robert Ballanger · Aulnay-sous-Bois · 93600</div>
              <div class="fh-service">Service de Cardiologie · Dr. Martin</div>
            </div>
            <div class="fh-conf-badge">CONFIDENTIEL</div>
          </div>
          <div class="fh-title">Fiche de Pré-Consultation</div>
          <div class="fh-subtitle">Générée par Alice · IA médicale · À remettre au médecin à l'entrée en consultation</div>
          <div class="fh-chips">
            <div class="fh-chip"><i class="fas fa-calendar-alt"></i> ${dateStr}</div>
            <div class="fh-chip"><i class="fas fa-clock"></i> ${timeStr}</div>
            <div class="fh-chip"><i class="fas fa-user-md"></i> Dr. Martin</div>
            <div class="fh-chip"><i class="fas fa-robot"></i> Mistral AI</div>
          </div>
        </div>

        <!-- Identité -->
        <div class="fiche-id-band">
          <div class="fib-title"><i class="fas fa-id-card"></i> Partie 1 · Identité administrative</div>
          <div class="fib-grid">
            <div class="fib-field">
              <div class="fib-lbl">Prénom</div>
              <div class="fib-val ${F.prenom ? '' : 'empty'}">${F.prenom || '—'}</div>
            </div>
            <div class="fib-field">
              <div class="fib-lbl">Nom de famille</div>
              <div class="fib-val ${F.nom ? '' : 'empty'}">${F.nom || '—'}</div>
            </div>
            <div class="fib-field">
              <div class="fib-lbl">Âge</div>
              <div class="fib-val ${F.age ? '' : 'empty'}">${F.age ? F.age + ' ans' : '—'}</div>
            </div>
            <div class="fib-field">
              <div class="fib-lbl">Adresse postale</div>
              <div class="fib-val ${F.adresse ? '' : 'empty'}" style="font-size:13px">${F.adresse || '—'}</div>
            </div>
          </div>
        </div>

        <!-- Motif de consultation -->
        <div class="fiche-section">
          <div class="fs-hdr">
            <div class="fs-icon blue"><i class="fas fa-stethoscope"></i></div>
            <div class="fs-title">Partie 2 · Anamnèse — Motif de consultation</div>
          </div>
          <div class="fs-grid">
            <div class="fs-field full"><div class="fs-lbl">Motif principal</div>${val('motif')}</div>
            <div class="fs-field full"><div class="fs-lbl">Description des symptômes</div>${val('symptomes')}</div>
            <div class="fs-field"><div class="fs-lbl">Durée des symptômes</div>${val('temporalite')}</div>
            <div class="fs-field"><div class="fs-lbl">Localisation anatomique</div>${val('localisation')}</div>
          </div>
        </div>

        <!-- EVA -->
        <div class="fiche-section">
          <div class="fs-hdr">
            <div class="fs-icon red"><i class="fas fa-thermometer-half"></i></div>
            <div class="fs-title">Évaluation de la douleur · Échelle EVA</div>
          </div>
          ${evaHTML}
        </div>

        <!-- Allergies -->
        <div class="fiche-section">
          <div class="fs-hdr">
            <div class="fs-icon red"><i class="fas fa-exclamation-triangle"></i></div>
            <div class="fs-title">Allergies connues</div>
          </div>
          ${allergHTML}
        </div>

        <!-- Traitements -->
        <div class="fiche-section">
          <div class="fs-hdr">
            <div class="fs-icon blue"><i class="fas fa-pills"></i></div>
            <div class="fs-title">Traitements en cours</div>
          </div>
          ${traitHTML}
        </div>

        <!-- Antécédents -->
        <div class="fiche-section">
          <div class="fs-hdr">
            <div class="fs-icon orange"><i class="fas fa-history"></i></div>
            <div class="fs-title">Antécédents médicaux &amp; chirurgicaux</div>
          </div>
          ${antecHTML}
        </div>

        <!-- Hygiène de vie -->
        <div class="fiche-section">
          <div class="fs-hdr">
            <div class="fs-icon green"><i class="fas fa-leaf"></i></div>
            <div class="fs-title">Hygiène de vie</div>
          </div>
          <div class="hygiene-grid">
            <div class="hygiene-card">
              <div class="hyg-icon">🚬</div>
              <div class="hyg-label">Tabac</div>
              <div class="hyg-val">${tabac}</div>
            </div>
            <div class="hygiene-card">
              <div class="hyg-icon">🍷</div>
              <div class="hyg-label">Alcool</div>
              <div class="hyg-val">${alcool}</div>
            </div>
          </div>
        </div>

        <!-- Impact -->
        <div class="fiche-section">
          <div class="fs-hdr">
            <div class="fs-icon purple"><i class="fas fa-bed"></i></div>
            <div class="fs-title">Impact sur la vie quotidienne</div>
          </div>
          ${impactHTML}
        </div>

        <!-- Pied de fiche -->
        <div class="fiche-foot">
          <div class="ff-left">
            <i class="fas fa-robot"></i>
            Généré par Alice · Mistral AI · CHI Robert Ballanger
          </div>
          <div class="ff-right">Collecté le ${dateStr} à ${timeStr}</div>
        </div>

      </div>
    </div>`;
}
