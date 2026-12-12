const $ = id => document.getElementById(id);

const read = k =>
  JSON.parse(localStorage.getItem(k) || '[]');

const write = (k, v) =>
  localStorage.setItem(k, JSON.stringify(v));

const uid = () => crypto.randomUUID();

const money = n =>
  Number(n || 0).toLocaleString('fr-FR') + ' FCFA';

const esc = s => String(s ?? '').replace(
  /[&<>"']/g,
  c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c])
);

const today = () =>
  new Date().toLocaleDateString('en-CA', {
    timeZone: 'Africa/Abidjan'
  });

const stamp = s => s
  ? new Date(s).toLocaleString('fr-FR', {
      timeZone: 'Africa/Abidjan'
    })
  : 'Heure non enregistrée';

/* DONNÉES EXISTANTES */

let suppliers = read('suppliers');
let expenses = read('expenses');

/* IDENTIFIANTS FOURNISSEURS */

if (suppliers.some(s => !s.id)) {
  suppliers = suppliers.map(s => ({
    ...s,
    id: s.id || uid()
  }));

  write('suppliers', suppliers);
}

/* CALCULS FINANCIERS */

const paid = e => Number(e.paid ?? e.amount);

const total = arr =>
  arr.reduce((a, e) => a + Number(e.amount || 0), 0);

const paidTotal = arr =>
  arr.reduce((a, e) => a + paid(e), 0);

const supplierName = id =>
  suppliers.find(s => s.id === id)?.name || '—';

/* STOCKAGE DES FACTURES */

const db = new Promise((resolve, reject) => {
  const r = indexedDB.open('eclatDocuments', 1);

  r.onupgradeneeded = () =>
    r.result.createObjectStore('files');

  r.onsuccess = () => resolve(r.result);

  r.onerror = () => reject(r.error);
});

async function fileOp(mode, fn) {
  const d = await db;

  return new Promise((resolve, reject) => {
    const t = d.transaction('files', mode);
    const r = fn(t.objectStore('files'));

    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/* OUVRIR UNE FACTURE */

async function openFile(id) {
  try {
    const f = await fileOp(
      'readonly',
      s => s.get(id)
    );

    if (!f) {
      throw Error('Document introuvable');
    }

    const url = URL.createObjectURL(f);

    $('preview').replaceChildren();

    const a = document.createElement('a');

    a.href = url;
    a.download = f.name || 'facture';
    a.textContent = 'Télécharger / ouvrir le fichier';

    $('preview').append(a);

    if (f.type.startsWith('image/')) {
      const im = document.createElement('img');
      im.src = url;
      $('preview').append(im);
    } else if (f.type === 'application/pdf') {
      const frame = document.createElement('iframe');
      frame.src = url;
      $('preview').append(frame);
    }

    $('documentDialog').showModal();

    $('documentDialog').onclose = () => {
      $('preview').replaceChildren();
      URL.revokeObjectURL(url);
    };

  } catch (e) {
    alert(e.message);
  }
}

/* AFFICHAGE DES PIÈCES JOINTES */

function docs(e) {
  return (e.files || []).map(f => `
    <button class="soft" data-file="${esc(f.id)}">
      📎 ${esc(f.name)}
    </button>
  `).join(' ');
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-file]');

  if (b) {
    openFile(b.dataset.file);
  }
});
