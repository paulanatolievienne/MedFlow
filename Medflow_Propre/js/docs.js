/* ══════════════════════════════════════════
   DOCS — Gestion des documents
   MedFlow · CHI Robert Ballanger
══════════════════════════════════════════ */

const DOC_CONFIG = {
  ordonnance: {
    listId:    'list-ordonnances',
    title:     '📋 Nouvelle ordonnance',
    iconClass: 'fa-file-prescription',
    colorClass: 'doc-blue',
  },
  examen: {
    listId:    'list-examens',
    title:     '🧪 Nouveau résultat d\'examen',
    iconClass: 'fa-vials',
    colorClass: 'doc-teal',
  },
  facture: {
    listId:    'list-factures',
    title:     '🧾 Nouvelle facture',
    iconClass: 'fa-file-invoice',
    colorClass: 'doc-orange',
  },
};


function openAddDoc(type) {
  const cfg = DOC_CONFIG[type];
  if (!cfg) return;

  document.getElementById('doc-type-input').value = type;
  document.getElementById('modal-doc-title').textContent = cfg.title;

  // Afficher/masquer les champs facture
  const isInvoice = type === 'facture';
  document.getElementById('field-inv-status').classList.toggle('hidden', !isInvoice);
  document.getElementById('field-inv-amounts').classList.toggle('hidden', !isInvoice);

  // Réinitialiser le formulaire
  document.getElementById('form-add-doc').reset();

  openModal('modal-add-doc');
}


function submitAddDoc(event) {
  event.preventDefault();

  const type     = document.getElementById('doc-type-input').value;
  const name     = document.getElementById('doc-name').value.trim();
  const dateVal  = document.getElementById('doc-date').value;
  const notes    = document.getElementById('doc-notes').value.trim();
  const cfg      = DOC_CONFIG[type];
  if (!cfg || !name) return;

  const dateDisplay = dateVal
    ? new Date(dateVal).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
    : new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

  let cardHTML = '';

  if (type === 'facture') {
    const statusVal  = document.getElementById('inv-status').value;
    const totalVal   = parseFloat(document.getElementById('inv-total').value) || 0;
    const resteVal   = parseFloat(document.getElementById('inv-reste').value) || 0;
    const statusMap  = { paid: ['paid', 'Payée'], part: ['part', 'Partielle'], pend: ['pend', 'En attente'] };
    const [cls, lbl] = statusMap[statusVal] || ['pend', 'En attente'];

    cardHTML = `
      <div class="doc-card invoice-card">
        <div class="doc-icon-wrap doc-orange"><i class="fas fa-file-invoice"></i></div>
        <div class="doc-info">
          <div class="doc-name-row">
            <span class="doc-name">${name}</span>
            <span class="inv-badge ${cls}">${lbl}</span>
          </div>
          <div class="doc-meta">${notes || 'CHI Robert Ballanger'} &nbsp;·&nbsp; ${dateDisplay}</div>
          <div class="inv-amounts">
            <span>Total : <b>${totalVal.toFixed(2)} €</b></span>
            <span class="inv-sep">·</span>
            <span>Remb. : <b>${(totalVal - resteVal).toFixed(2)} €</b></span>
            <span class="inv-sep">·</span>
            <span class="inv-reste">Reste : <b>${resteVal.toFixed(2)} €</b></span>
          </div>
        </div>
        <div class="doc-btns">
          <button class="btn-doc-ghost"><i class="fas fa-eye"></i> Détails</button>
          <button class="btn-doc-fill"><i class="fas fa-download"></i> PDF</button>
        </div>
      </div>`;
  } else {
    cardHTML = `
      <div class="doc-card">
        <div class="doc-icon-wrap ${cfg.colorClass}"><i class="fas ${cfg.iconClass}"></i></div>
        <div class="doc-info">
          <div class="doc-name">${name}</div>
          <div class="doc-meta">${notes || 'CHI Robert Ballanger'} &nbsp;·&nbsp; ${dateDisplay}</div>
        </div>
        <div class="doc-btns">
          <button class="btn-doc-ghost"><i class="fas fa-eye"></i> Voir</button>
          <button class="btn-doc-fill"><i class="fas fa-download"></i> PDF</button>
        </div>
      </div>`;
  }

  const list = document.getElementById(cfg.listId);
  if (list) {
    const tmp = document.createElement('div');
    tmp.innerHTML = cardHTML.trim();
    list.prepend(tmp.firstChild);
  }

  closeModal('modal-add-doc');
}
