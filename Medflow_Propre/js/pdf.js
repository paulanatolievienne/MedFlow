/* ══════════════════════════════════════════
   PDF — Fiche de pré-consultation médicale
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */

function generatePDF() {
  if (!window.jspdf) { alert('jsPDF non disponible.'); return; }
  if (!App.ficheData || Object.keys(App.ficheData).length === 0) {
    alert('La fiche n\'est pas encore générée. Terminez la conversation avec Alice.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const F   = App.ficheData;
  const now = new Date();

  const dateStr  = now.toLocaleDateString('fr-FR',  { day: '2-digit', month: 'long', year: 'numeric' });
  const timeStr  = now.toLocaleTimeString('fr-FR',  { hour: '2-digit', minute: '2-digit' });
  const refNum   = `MF-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}-${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;

  /* ──────────────────────────────────────────
     PALETTE
  ────────────────────────────────────────── */
  const NAVY        = [15,  35,  75];
  const BLUE        = [29,  111, 164];
  const TEAL        = [10,  143, 126];
  const WHITE       = [255, 255, 255];
  const DARK        = [22,  36,  52];
  const GRAY        = [71,  84,  103];
  const LIGHT       = [148, 163, 184];
  const BORDER      = [210, 222, 234];
  const BG_PAGE     = [250, 252, 255];
  const BG_BLUE     = [239, 246, 252];
  const BG_SECTION  = [245, 248, 251];
  const RED         = [192, 38,  38];
  const RED_BG      = [254, 242, 242];
  const RED_BORDER  = [252, 165, 165];
  const GREEN       = [16,  140, 84];
  const GREEN_BG    = [236, 253, 245];
  const GREEN_BOR   = [110, 200, 150];
  const ORANGE      = [180, 98,  8];
  const ORANGE_BG   = [255, 247, 237];
  const PURPLE      = [101, 53,  180];

  /* ──────────────────────────────────────────
     CONSTANTES DE MISE EN PAGE
  ────────────────────────────────────────── */
  const PW = 210;
  const ML = 14;
  const MR = 196;
  const CW = 182;        // content width
  const HEADER_H = 40;
  const FOOTER_Y = 280;

  let y = 0;
  let currentPage = 1;

  /* ──────────────────────────────────────────
     HELPERS
  ────────────────────────────────────────── */
  const sf = (...c) => doc.setFillColor(...c);
  const sd = (...c) => doc.setDrawColor(...c);
  const sc = (...c) => doc.setTextColor(...c);
  const ft = (s, sz) => { doc.setFont('helvetica', s); doc.setFontSize(sz); };

  function checkPage(needed = 20) {
    if (y + needed > FOOTER_Y) { doc.addPage(); currentPage++; drawPageBg(); y = 20; }
  }

  function drawPageBg() {
    sf(...BG_PAGE);
    doc.rect(0, 0, PW, 297, 'F');
  }

  /* ──────────────────────────────────────────
     EN-TÊTE (toutes pages sauf p.1 gérée séparément)
  ────────────────────────────────────────── */
  function drawRunningHeader() {
    sf(...NAVY);
    doc.rect(0, 0, PW, 12, 'F');
    sf(...TEAL);
    doc.rect(0, 12, PW, 2, 'F');

    sc(...WHITE);
    ft('bold', 7.5);
    doc.text('CHI ROBERT BALLANGER  -  FICHE DE PRE-CONSULTATION', ML, 8.5);

    sc(180, 210, 240);
    ft('normal', 6.5);
    const name = `${F.prenom || ''} ${F.nom || ''}`.trim();
    doc.text(`${name}  -  Ref. ${refNum}  -  ${dateStr}`, MR, 8.5, { align: 'right' });
  }

  /* ──────────────────────────────────────────
     PIED DE PAGE (commun)
  ────────────────────────────────────────── */
  function drawFooter(pageNum, total) {
    sf(...BG_SECTION);
    doc.rect(0, FOOTER_Y, PW, 17, 'F');
    sd(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(ML, FOOTER_Y, MR, FOOTER_Y);

    sc(...RED);
    ft('bold', 6.5);
    doc.text('DOCUMENT MEDICAL CONFIDENTIEL  -  A remettre au medecin des l\'entree en consultation', ML, FOOTER_Y + 5.5);

    sc(...LIGHT);
    ft('normal', 6);
    doc.text(`Genere par Alice IA  -  MedFlow  -  CHI Robert Ballanger`, ML, FOOTER_Y + 10.5);

    ft('bold', 7);
    sc(...GRAY);
    doc.text(`Page ${pageNum} / ${total}`, MR, FOOTER_Y + 10.5, { align: 'right' });

    sc(...BORDER);
    ft('normal', 5.5);
    doc.text(refNum, MR, FOOTER_Y + 5.5, { align: 'right' });
  }

  /* ──────────────────────────────────────────
     SECTION HEADER
  ────────────────────────────────────────── */
  function sectionHeader(title, color) {
    checkPage(18);
    // Barre gauche colorée
    sf(...color);
    doc.rect(ML, y, 4, 9, 'F');
    // Fond section
    sf(...BG_SECTION);
    doc.rect(ML + 4, y, CW - 4, 9, 'F');
    // Titre
    sc(...color);
    ft('bold', 9);
    doc.text(title.toUpperCase(), ML + 10, y + 6.5);
    // Ligne séparatrice
    sd(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(ML, y + 9, MR, y + 9);
    y += 15;
  }

  /* ──────────────────────────────────────────
     CHAMP STANDARD
  ────────────────────────────────────────── */
  function field(label, value, opts = {}) {
    if (!value) return;
    const v = String(value).trim();
    if (!v || ['non', 'no', '-', '—'].includes(v.toLowerCase())) return;

    checkPage(14);

    if (opts.box) {
      sf(...(opts.boxColor || BG_BLUE));
      sd(...(opts.boxBorder || BORDER));
      doc.setLineWidth(0.3);
      const lines = doc.splitTextToSize(v, CW - 10);
      const h = Math.max(14, lines.length * 5.5 + 9);
      doc.roundedRect(ML, y, CW, h, 2, 2, 'FD');
      sc(...LIGHT);
      ft('bold', 6.5);
      doc.text(label.toUpperCase(), ML + 4, y + 5.5);
      sc(...DARK);
      ft('normal', 9.5);
      doc.text(lines, ML + 4, y + 11);
      y += h + 5;
    } else {
      sc(...LIGHT);
      ft('bold', 6.5);
      doc.text(label.toUpperCase(), ML + 2, y);
      y += 4.5;
      sc(...DARK);
      ft('normal', 9.5);
      const lines = doc.splitTextToSize(v, CW - 4);
      doc.text(lines, ML + 2, y);
      y += lines.length * 5.5 + 6;
    }
  }

  /* ══════════════════════════════════════════
     PAGE 1 — FICHE MÉDICALE
  ══════════════════════════════════════════ */

  drawPageBg();

  /* ── EN-TÊTE PAGE 1 ── */
  sf(...NAVY);
  doc.rect(0, 0, PW, 36, 'F');
  sf(...TEAL);
  doc.rect(0, 33, PW, 4, 'F');

  // Logo texte gauche
  sc(...WHITE);
  ft('bold', 8);
  doc.text('CHI ROBERT BALLANGER', ML, 10);
  sc(170, 205, 235);
  ft('normal', 6.5);
  doc.text('93600 AULNAY-SOUS-BOIS  -  ILE-DE-FRANCE', ML, 15.5);

  // Titre principal
  sc(...WHITE);
  ft('bold', 17);
  doc.text('FICHE DE PRE-CONSULTATION', ML, 26);
  sc(170, 205, 235);
  ft('normal', 7);
  doc.text('Collecte realisee par Alice  -  Intelligence artificielle medicale  -  Non valeur diagnostique', ML, 31.5);

  // Badge CONFIDENTIEL
  sf(...WHITE);
  doc.setLineWidth(0);
  doc.roundedRect(153, 9, 42, 16, 2, 2, 'F');
  sc(...NAVY);
  ft('bold', 8);
  doc.text('CONFIDENTIEL', 174, 15.5, { align: 'center' });
  sc(...GRAY);
  ft('normal', 5.5);
  doc.text('Donnees de sante - Art. 9 RGPD', 174, 20, { align: 'center' });

  y = 42;

  /* ── BANNIÈRE PATIENT ── */
  sf(...BG_BLUE);
  sd(...BORDER);
  doc.setLineWidth(0.4);
  doc.roundedRect(ML, y, CW, 28, 2, 2, 'FD');
  // Barre gauche bleue
  sf(...BLUE);
  doc.rect(ML, y, 4, 28, 'F');

  // Nom patient
  sc(...BLUE);
  ft('bold', 6.5);
  doc.text('PATIENT', ML + 8, y + 7);
  const fullName = `${F.prenom || ''} ${F.nom || ''}`.trim() || 'Non renseigne';
  sc(...DARK);
  ft('bold', 16);
  doc.text(fullName, ML + 8, y + 17);
  sc(...GRAY);
  ft('normal', 9);
  const infoLine = [F.age ? F.age + ' ans' : null, F.adresse || null].filter(Boolean).join('   -   ');
  doc.text(infoLine || 'Informations non renseignees', ML + 8, y + 24);

  // Infos document (droite)
  sc(...LIGHT);
  ft('bold', 6);
  doc.text('DATE DE CONSULTATION', MR - 2, y + 7, { align: 'right' });
  sc(...DARK);
  ft('bold', 8.5);
  doc.text(`${dateStr}   ${timeStr}`, MR - 2, y + 13, { align: 'right' });
  sc(...LIGHT);
  ft('bold', 6);
  doc.text('REFERENCE DOCUMENT', MR - 2, y + 20, { align: 'right' });
  sc(...GRAY);
  ft('normal', 7.5);
  doc.text(refNum, MR - 2, y + 26, { align: 'right' });

  y += 34;

  /* ── MOTIF DE CONSULTATION ── */
  sectionHeader('Motif de consultation', BLUE);
  field('Motif principal', F.motif,      { box: true });
  field('Symptomes et description', F.symptomes,  { box: true });
  field('Debut et evolution', F.temporalite);
  field('Localisation et irradiation', F.localisation);

  /* ── EVALUATION DE LA DOULEUR ── */
  sectionHeader('Evaluation de la douleur  -  Echelle EVA 0-10', RED);

  const evaRaw   = F.intensite || '';
  const evaMatch = evaRaw.match(/\b([0-9]|10)\b/);
  const evaNum   = evaMatch ? parseInt(evaMatch[0]) : null;

  if (evaNum !== null) {
    checkPage(30);

    const evaC  = evaNum <= 3 ? GREEN  : evaNum <= 6 ? ORANGE  : RED;
    const evaBg = evaNum <= 3 ? GREEN_BG : evaNum <= 6 ? ORANGE_BG : RED_BG;
    const evaTx = evaNum <= 3 ? 'LEGERE'  : evaNum <= 6 ? 'MODEREE'  : 'SEVERE';

    // Fond de barre
    const barX = ML + 2;
    const barW = CW - 52;
    const barH = 10;
    sf(220, 230, 240);
    doc.roundedRect(barX, y, barW, barH, 2, 2, 'F');

    // Barre remplie avec dégradé simulé (segments)
    const segments = 10;
    const segW = barW / segments;
    for (let i = 0; i < segments; i++) {
      if (i >= evaNum) continue;
      const t = i / 9;
      // Dégradé vert → orange → rouge
      let r, g, b;
      if (t < 0.5) {
        r = Math.round(46  + t * 2 * (245 - 46));
        g = Math.round(160 + t * 2 * (158 - 160));
        b = Math.round(98  + t * 2 * (11  - 98));
      } else {
        r = Math.round(245 + (t - 0.5) * 2 * (192 - 245));
        g = Math.round(158 + (t - 0.5) * 2 * (38  - 158));
        b = Math.round(11  + (t - 0.5) * 2 * (38  - 11));
      }
      sf(r, g, b);
      const rx = barX + i * segW;
      const isFirst = i === 0;
      const isLast  = i === evaNum - 1;
      if (isFirst || isLast) doc.roundedRect(rx, y, segW + 0.5, barH, isFirst ? 2 : 0, isLast ? 2 : 0, 'F');
      else doc.rect(rx, y, segW + 0.5, barH, 'F');
    }

    // Graduations 0, 5, 10
    sc(...LIGHT);
    ft('normal', 6);
    doc.text('0', barX, y + barH + 5);
    doc.text('5', barX + barW / 2 - 1, y + barH + 5);
    doc.text('10', barX + barW - 4, y + barH + 5);
    // Ticks
    sd(...LIGHT);
    doc.setLineWidth(0.2);
    doc.line(barX, y + barH, barX, y + barH + 2.5);
    doc.line(barX + barW / 2, y + barH, barX + barW / 2, y + barH + 2.5);
    doc.line(barX + barW, y + barH, barX + barW, y + barH + 2.5);

    // Score callout
    sf(...evaBg);
    sd(...evaC);
    doc.setLineWidth(0.6);
    doc.roundedRect(MR - 46, y - 2, 46, 22, 3, 3, 'FD');
    sc(...evaC);
    ft('bold', 24);
    doc.text(`${evaNum}/10`, MR - 23, y + 10.5, { align: 'center' });
    ft('bold', 8);
    doc.text(evaTx, MR - 23, y + 17, { align: 'center' });

    y += 26;
  } else {
    field('Intensite declaree', evaRaw || 'Non renseigne');
  }

  /* ── ALLERGIES ── */
  sectionHeader('Allergies et contre-indications connues', RED);

  const aV  = F.allergies || '';
  const aNo = !aV || ['non', 'no', 'aucune', 'aucun'].some(k => aV.toLowerCase().includes(k));

  checkPage(16);
  if (aNo) {
    sf(...GREEN_BG);
    sd(...GREEN_BOR);
    doc.setLineWidth(0.5);
    doc.roundedRect(ML, y, CW, 12, 2, 2, 'FD');
    sc(...GREEN);
    ft('bold', 9);
    doc.text('AUCUNE ALLERGIE CONNUE DECLAREE', ML + 7, y + 5.5);
    sc(80, 170, 120);
    ft('normal', 6.5);
    doc.text('Information recueillie par Alice - a confirmer avec le patient lors de la consultation', ML + 7, y + 9.5);
    y += 18;
  } else {
    aV.split(/[,;\n]+/).filter(s => s.trim()).forEach(al => {
      checkPage(14);
      sf(...RED_BG);
      sd(...RED_BORDER);
      doc.setLineWidth(0.5);
      doc.roundedRect(ML, y, CW, 12, 2, 2, 'FD');
      // Barre rouge gauche
      sf(...RED);
      doc.rect(ML, y, 4, 12, 'F');
      sc(...RED);
      ft('bold', 9.5);
      doc.text(`ALLERGIE : ${al.trim().toUpperCase()}`, ML + 8, y + 5.5);
      sc(180, 50, 50);
      ft('normal', 7);
      doc.text('Signalement critique  -  Verification obligatoire avant toute prescription', ML + 8, y + 9.5);
      y += 15;
    });
    y += 2;
  }

  /* ── ANTÉCÉDENTS ── */
  sectionHeader('Antecedents medicaux et chirurgicaux', ORANGE);
  const antV = F.antecedents || '';
  const antTx = ['non', 'no', 'aucun'].some(k => antV.toLowerCase().includes(k))
    ? 'Aucun antecedent medical ou chirurgical declare' : antV || 'Non renseigne';
  field('Antecedents declares', antTx, { box: true, boxColor: ORANGE_BG, boxBorder: [240, 180, 80] });

  /* ── TRAITEMENTS ── */
  sectionHeader('Traitements et medicaments en cours', BLUE);
  const tV = F.traitements || '';
  if (!tV || ['non', 'no', 'aucun'].some(k => tV.toLowerCase().includes(k))) {
    checkPage(10);
    sc(...LIGHT);
    ft('italic', 9);
    doc.text('Aucun medicament en cours declare', ML + 2, y + 1);
    y += 10;
  } else {
    tV.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).forEach((med, i) => {
      checkPage(11);
      sf(...BG_BLUE);
      sd(...BORDER);
      doc.setLineWidth(0.25);
      doc.roundedRect(ML, y, CW, 9, 2, 2, 'FD');
      sf(...BLUE);
      doc.circle(ML + 6.5, y + 4.5, 3.2, 'F');
      sc(...WHITE);
      ft('bold', 7);
      doc.text(`${i + 1}`, ML + 6.5, y + 5.5, { align: 'center' });
      sc(...DARK);
      ft('normal', 9);
      const lines = doc.splitTextToSize(med, CW - 16);
      doc.text(lines[0], ML + 13, y + 5.8);
      y += 11.5;
    });
    y += 2;
  }

  /* ── HYGIÈNE DE VIE ── */
  sectionHeader('Hygiene de vie', TEAL);
  checkPage(28);

  const hV  = F.hygiene || '';
  const hL  = hV.toLowerCase();
  const tabac  = hL.includes('tabac') || hL.includes('fum') ? 'Oui'  : ['non','jamais','ni'].some(k=>hL.includes(k)) ? 'Non' : hV ? hV.slice(0,22) : 'N.R.';
  const alcool = hL.includes('alcool') || hL.includes('boi') ? 'Oui' : ['non','jamais','ni'].some(k=>hL.includes(k)) ? 'Non' : '—';
  const sport  = hL.includes('sport') || hL.includes('activite') || hL.includes('exerc') ? 'Oui' : ['sedent','non','pas'].some(k=>hL.includes(k)) ? 'Non' : '—';

  const CARD_W = 55;
  const cards  = [
    { label: 'TABAC',              value: tabac,  x: ML },
    { label: 'ALCOOL',             value: alcool, x: ML + CARD_W + 5.5 },
    { label: 'ACTIVITE PHYSIQUE',  value: sport,  x: ML + (CARD_W + 5.5) * 2 },
  ];
  cards.forEach(c => {
    sf(...BG_SECTION);
    sd(...BORDER);
    doc.setLineWidth(0.3);
    doc.roundedRect(c.x, y, CARD_W, 18, 2, 2, 'FD');
    sc(...TEAL);
    ft('bold', 6.5);
    doc.text(c.label, c.x + CARD_W / 2, y + 6.5, { align: 'center' });
    const vColor = c.value === 'Oui' ? RED : c.value === 'Non' ? GREEN : GRAY;
    sc(...vColor);
    ft('bold', 12);
    doc.text(c.value, c.x + CARD_W / 2, y + 14.5, { align: 'center' });
  });
  y += 25;

  /* ── IMPACT ── */
  sectionHeader('Impact sur la vie quotidienne et contexte recent', PURPLE);
  const impV = F.impact || '';
  field('Impact declare', ['non','no'].includes(impV.toLowerCase().trim()) ? 'Pas de perturbation declaree' : impV || 'Non renseigne');

  /* ── NOTES DU MÉDECIN ── */
  checkPage(38);
  sectionHeader('Observations du medecin  -  A remplir lors de la consultation', GRAY);
  const LINE_GAP = 9;
  const LINE_CNT = 4;
  sd(...BORDER);
  doc.setLineWidth(0.25);
  for (let i = 0; i < LINE_CNT; i++) {
    checkPage(LINE_GAP + 2);
    doc.line(ML + 2, y + LINE_GAP, MR - 2, y + LINE_GAP);
    y += LINE_GAP;
  }
  y += 6;

  /* ══════════════════════════════════════════
     PAGE 2 — TRANSCRIPTION DU DIALOGUE
  ══════════════════════════════════════════ */
  doc.addPage();
  currentPage++;
  drawPageBg();
  drawRunningHeader();
  y = 20;

  sf(...NAVY);
  doc.rect(ML, y, CW, 11, 'F');
  sc(...WHITE);
  ft('bold', 9);
  doc.text('TRANSCRIPTION COMPLETE DU DIALOGUE AVEC ALICE', ML + 4, y + 7.5);
  sc(200, 220, 240);
  ft('normal', 7);
  doc.text(`${fullName.toUpperCase()}  -  ${dateStr}  -  ${timeStr}`, MR - 2, y + 7.5, { align: 'right' });
  y += 14;

  sc(...LIGHT);
  ft('italic', 7.5);
  doc.text('Ce document retranscrit l\'integralite de la conversation collectee automatiquement par Alice IA. Non valeur diagnostique.', ML + 2, y);
  y += 7;

  const rows = App.msgHist
    .filter(m => m.role !== 'system')
    .map(m => [
      m.role === 'user' ? 'Patient' : 'Alice IA',
      m.content
    ]);

  doc.autoTable({
    startY:   y,
    head:     [['Interlocuteur', 'Message']],
    body:     rows,
    margin:   { left: ML, right: 14 },
    theme:    'plain',
    headStyles: {
      fillColor:  NAVY,
      textColor:  WHITE,
      fontStyle:  'bold',
      fontSize:   8.5,
      cellPadding: 5,
    },
    columnStyles: {
      0: { cellWidth: 28, fontStyle: 'bold', halign: 'center' },
      1: { cellWidth: 154 },
    },
    styles: {
      fontSize:    8.5,
      cellPadding: 5,
      lineColor:   BORDER,
      lineWidth:   0.25,
      textColor:   DARK,
      overflow:    'linebreak',
    },
    alternateRowStyles: { fillColor: BG_SECTION },
    didParseCell: d => {
      if (d.column.index === 0 && d.row.section === 'body') {
        d.cell.styles.textColor = d.cell.raw === 'Alice IA' ? BLUE : DARK;
        d.cell.styles.fillColor = d.cell.raw === 'Alice IA' ? BG_BLUE : WHITE;
      }
    },
    didDrawPage: () => {
      drawPageBg();
      drawRunningHeader();
    },
  });

  /* ══════════════════════════════════════════
     PIEDS DE PAGE (toutes pages)
  ══════════════════════════════════════════ */
  const total = doc.internal.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    drawFooter(p, total);
  }

  /* ── SAUVEGARDE ── */
  const nomF = (F.nom || 'patient').replace(/\s+/g, '_');
  doc.save(`Fiche_${nomF}_${now.toISOString().slice(0, 10)}.pdf`);
}
