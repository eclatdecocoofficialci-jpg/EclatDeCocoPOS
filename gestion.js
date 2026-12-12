const $ = id => document.getElementById(id);

const read = k =>
  JSON.parse(localStorage.getItem(k) || '[]');

const write = (k,v) =>
  localStorage.setItem(k,JSON.stringify(v));

const uid = () => crypto.randomUUID();

const money = n =>
  Number(n || 0).toLocaleString('fr-FR') + ' FCFA';

const esc = s => String(s ?? '').replace(
  /[&<>"']/g,
  c => ({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c])
);

const today = () =>
  new Date().toLocaleDateString('en-CA',{
    timeZone:'Africa/Abidjan'
  });

const stamp = s => s
  ? new Date(s).toLocaleString('fr-FR',{
      timeZone:'Africa/Abidjan'
    })
  : 'Heure non enregistrée';

/* ================= DONNÉES ================= */

let suppliers = [];
let expenses = [];

function syncData(){

  suppliers = read('suppliers');
  expenses = read('expenses');

  if(suppliers.some(s => !s.id)){

    suppliers = suppliers.map(s => ({
      ...s,
      id:s.id || uid()
    }));

    write('suppliers',suppliers);

  }

}

syncData();

/* ================= FOURNISSEURS ================= */

function normalizeName(value){

  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'')
    .trim()
    .replace(/\s+/g,' ')
    .toLowerCase();

}

function findSupplierByName(name){

  syncData();

  return suppliers.find(s =>
    normalizeName(s.name) === normalizeName(name)
  );

}

/* ================= CRÉATION RAPIDE ================= */

function createQuickSupplier(data){

  syncData();

  const name = String(data.name || '').trim();

  if(!name){

    throw new Error('Nom du fournisseur obligatoire');

  }

  const existing = findSupplierByName(name);

  if(existing){

    return {
      supplier:existing,
      created:false
    };

  }

  const supplier = {

    id:uid(),

    name:name,

    company:String(data.company || '').trim(),

    phone:String(data.phone || '').trim(),

    email:String(data.email || '').trim(),

    address:String(data.address || '').trim(),

    country:data.country || '',

    type:data.type || 'Autre',

    website:'',

    notes:'',

    createdAt:new Date().toISOString(),

    updatedAt:new Date().toISOString()

  };

  const next = [...suppliers,supplier];

  write('suppliers',next);

  suppliers = next;

  document.dispatchEvent(
    new Event('suppliersUpdated')
  );

  return {
    supplier,
    created:true
  };

}

/* ================= LISTE FOURNISSEURS ================= */

function refreshSupplierSelect(selectedId){

  const select = $('supplier');

  if(!select) return;

  const previous = selectedId ?? select.value;

  syncData();

  const sorted = [...suppliers].sort(
    (a,b) => String(a.name || '').localeCompare(
      String(b.name || ''),'fr'
    )
  );

  select.innerHTML =
    '<option value="">Sans fournisseur</option>';

  sorted.forEach(s => {

    const option = document.createElement('option');

    option.value = s.id;

    option.textContent = s.name;

    select.appendChild(option);

  });

  if($('quickSupplierDialog')){

    const option = document.createElement('option');

    option.value = '__new_supplier__';

    option.textContent = '+ Ajouter un fournisseur';

    select.appendChild(option);

  }

  const exists = Array.from(select.options)
    .some(o => o.value === previous);

  select.value = exists ? previous : '';

}

/* ================= SYNCHRONISATION ================= */

function refreshSharedData(){

  syncData();

  refreshSupplierSelect();

}

window.addEventListener('pageshow',refreshSharedData);

window.addEventListener('focus',refreshSharedData);

document.addEventListener('visibilitychange',() => {

  if(!document.hidden){

    refreshSharedData();

  }

});

window.addEventListener('storage',event => {

  if(
    event.key === 'suppliers' ||
    event.key === 'expenses' ||
    event.key === null
  ){

    refreshSharedData();

  }

});

document.addEventListener(
  'suppliersUpdated',
  refreshSharedData
);

/* ================= CALCULS FINANCIERS ================= */

const paid = e => Number(e.paid ?? e.amount);

const total = arr =>
  arr.reduce((a,e) => a + Number(e.amount || 0),0);

const paidTotal = arr =>
  arr.reduce((a,e) => a + paid(e),0);

const supplierName = id =>
  suppliers.find(s => s.id === id)?.name || '—';

/* ================= STOCKAGE FACTURES ================= */

let db = null;

function getDocumentsDB(){

  if(!db){

    db = new Promise((resolve,reject) => {

      const r = indexedDB.open('eclatDocuments',1);

      r.onupgradeneeded = () => {

        if(!r.result.objectStoreNames.contains('files')){

          r.result.createObjectStore('files');

        }

      };

      r.onsuccess = () => resolve(r.result);

      r.onerror = () => reject(r.error);

    }).catch(error => {

      db = null;

      throw error;

    });

  }

  return db;

}

async function fileOp(mode,fn){

  const d = await getDocumentsDB();

  return new Promise((resolve,reject) => {

    const t = d.transaction('files',mode);

    const r = fn(t.objectStore('files'));

    t.oncomplete = () => resolve(r.result);

    t.onerror = () => reject(t.error);

    t.onabort = () => reject(
      t.error || new Error('Transaction annulée')
    );

  });

}

/* ================= OUVRIR FACTURE ================= */

async function openFile(id){

  let url = null;

  try{

    const f = await fileOp(
      'readonly',
      s => s.get(id)
    );

    if(!f){

      throw new Error('Document introuvable');

    }

    const preview = $('preview');

    const dialog = $('documentDialog');

    if(!preview || !dialog){

      throw new Error('Fenêtre de document indisponible');

    }

    url = URL.createObjectURL(f);

    preview.replaceChildren();

    const a = document.createElement('a');

    a.href = url;

    a.download = f.name || 'facture';

    a.textContent = 'Télécharger / ouvrir le fichier';

    preview.append(a);

    if(f.type.startsWith('image/')){

      const im = document.createElement('img');

      im.src = url;

      preview.append(im);

    }else if(f.type === 'application/pdf'){

      const frame = document.createElement('iframe');

      frame.src = url;

      preview.append(frame);

    }

    dialog.showModal();

    dialog.onclose = () => {

      preview.replaceChildren();

      URL.revokeObjectURL(url);

    };

  }catch(error){

    if(url) URL.revokeObjectURL(url);

    alert(error.message);

  }

}

/* ================= PIÈCES JOINTES ================= */

function docs(e){

  return (e.files || []).map(f => `

    <button
      type="button"
      class="soft"
      data-file="${esc(f.id)}">

      📎 ${esc(f.name)}

    </button>

  `).join(' ');

}

document.addEventListener('click',e => {

  const b = e.target.closest('[data-file]');

  if(b){

    openFile(b.dataset.file);

  }

});
