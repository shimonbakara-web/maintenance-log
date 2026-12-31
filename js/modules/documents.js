// =====================================================================
// documents.js - בלוק מסמכים: קובץ אחד, סיווג, וקישור לפריט אחד או לכמה
// =====================================================================

const DOC_BUCKET = 'attachments';
const DOC_CATEGORIES = ['חשבונית', 'הצעת מחיר', 'תסקיר בדיקה', 'תעודת אחריות', 'חוזה שירות', 'הוראות הפעלה', 'תמונה', 'אחר'];
const DOC_ACCEPT = 'image/*,.pdf,.doc,.docx,.xls,.xlsx';
const DOC_MIME = {
  pdf: 'application/pdf', doc: 'application/msword', xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const newestDoc = (a, b) => String(b.doc_date ?? '').localeCompare(String(a.doc_date ?? '')) || String(b.created_at).localeCompare(String(a.created_at));

async function loadDocs() {
  const [docs, links] = await Promise.all([
    q(sb.from('documents').select('*')),
    q(sb.from('document_assets').select('document_id,asset_id')),
  ]);
  return { docs: docs.sort(newestDoc), links };
}
const assetIdsOf = (links, docId) => links.filter(l => l.document_id === docId).map(l => l.asset_id);

// שורת מסמך. לחיצה על השם פותחת את הקובץ
const docRow = (d, sub) => `
  <div class="event-line">
    <div class="grow">
      <span class="badge">${esc(d.category)}</span> ${d.doc_date ? `<span class="muted small">${fmtDate(d.doc_date)}</span>` : ''}
      <button class="doc-open" data-act="openDoc" data-id="${d.id}">${iconHtml(d.mime_type?.startsWith('image/') ? 'camera' : 'file-text')} ${esc(d.title)}</button>
      ${sub ? `<div class="muted small">${sub}</div>` : ''}
      ${d.notes ? `<div class="small">${esc(d.notes)}</div>` : ''}
    </div>
    <button class="btn small" data-act="editDoc" data-id="${d.id}" aria-label="עריכת ${esc(d.title)}">✎</button>
  </div>`;

// הקובץ פרטי, ולכן נפתח דרך קישור זמני שנוצר ברגע הלחיצה
async function openDoc(d) {
  const win = window.open('', '_blank'); // נפתח מיד, אחרת הדפדפן חוסם חלון חדש
  if (win) win.opener = null;
  const { data, error } = await sb.storage.from(DOC_BUCKET).createSignedUrl(d.storage_path, 600);
  if (error) {
    console.error(error);
    win?.close();
    toast('לא הצלחתי לפתוח את הקובץ: ' + error.message, 'error');
  } else if (win) win.location.href = data.signedUrl;
  else location.href = data.signedUrl;
}

// ---------- מסך כל המסמכים ----------
let docFilter = '';
async function screenDocuments() {
  setPage({ title: 'מסמכים', back: '#/' });
  const [data, { docs, links }, vendors] = await Promise.all([loadPlaces(), loadDocs(), q(sb.from('vendors').select('*'))]);
  if (docFilter && !docs.some(d => d.category === docFilter)) docFilter = '';

  const linkedTo = d => {
    const items = assetIdsOf(links, d.id).map(id => data.items.find(i => i.id === id)).filter(Boolean);
    if (!items.length) return 'לא מקושר לאף פריט';
    const names = items.slice(0, 3).map(i => `${i.name} (${data.buildings.find(b => b.id === i.building_id)?.name})`).join(', ');
    return names + (items.length > 3 ? ` ועוד ${items.length - 3}` : '');
  };
  const subOf = d => esc([vendors.find(v => v.id === d.vendor_id)?.name, linkedTo(d)].filter(Boolean).join(' · '));
  const cats = DOC_CATEGORIES.filter(c => docs.some(d => d.category === c));

  app().innerHTML = `
    <div class="toolbar"><div class="grow muted">${docs.length ? `${docs.length === 1 ? 'מסמך אחד' : `${docs.length} מסמכים`}` : ''}</div>
      <button class="btn primary" data-act="addDoc">+ מסמך</button></div>
    ${docs.length ? `
      <input class="search" id="docSearch" type="search" placeholder="חיפוש לפי שם, חברה או תשתית" aria-label="חיפוש מסמך" />
      <select id="docCat" class="search" aria-label="סינון לפי סיווג"><option value="">כל הסיווגים</option>
        ${cats.map(c => `<option ${c === docFilter ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <div class="card history" id="docList"></div>`
    : emptyBox('📄', 'עדיין אין מסמכים.')}`;

  const render = () => {
    const text = normHe($('#docSearch').value);
    docFilter = $('#docCat').value;
    const shown = docs.filter(d => (!docFilter || d.category === docFilter)
      && normHe(`${d.title} ${d.notes ?? ''} ${vendors.find(v => v.id === d.vendor_id)?.name ?? ''} ${
        assetIdsOf(links, d.id).map(id => data.items.find(i => i.id === id)?.name).join(' ')}`).includes(text));
    $('#docList').innerHTML = shown.map(d => docRow(d, subOf(d))).join('') || '<div class="muted small">לא נמצאו מסמכים</div>';
  };
  if (docs.length) {
    $('#docSearch').oninput = render;
    $('#docCat').onchange = render;
    render();
  }

  bindActions({
    addDoc: () => openDocForm(data, vendors, []),
    openDoc: id => openDoc(docs.find(d => d.id === id)),
    editDoc: id => openDocForm(data, vendors, assetIdsOf(links, id), docs.find(d => d.id === id)),
  });
}

// ---------- טופס מסמך: העלאה או עריכה ----------
async function openDocForm(data, vendors, assetIds, doc) {
  if (!data.items.length) { toast('קודם צריך להוסיף תשתית אחת לפחות', 'error'); return; }
  const sites = await q(sb.from('sites').select('*').order('created_at'));
  const chosen = new Set(assetIds);

  openForm({
    title: doc ? 'עריכת מסמך' : 'מסמך חדש',
    fields: [
      ...(doc ? [] : [{ name: 'file', label: 'קובץ או צילום', type: 'file', required: true,
        hint: `תמונה, PDF, Word או Excel, עד ${APP_CONFIG.MAX_FILE_MB}MB` }]),
      { name: 'title', label: 'שם המסמך', required: true, value: doc?.title, placeholder: 'לדוגמה: תיקון דלת מעלית' },
      { name: 'category', label: 'סיווג', type: 'select', value: doc?.category, options: DOC_CATEGORIES.map(c => [c, c]) },
      { name: 'doc_date', label: 'תאריך המסמך', type: 'date', value: doc?.doc_date },
      { name: 'vendor_id', label: 'חברה', type: 'select', value: doc?.vendor_id, options: [['', 'בלי חברה'], ...vendors.map(v => [v.id, v.name])] },
      { name: 'notes', label: 'הערות', type: 'textarea', value: doc?.notes },
    ],
    submitLabel: doc ? 'שמירה' : 'העלאה',
    onSubmit: async v => {
      if (!chosen.size) { toast('צריך לסמן לפחות תשתית אחת', 'error'); throw new Error('targets'); }
      const row = { title: v.title, category: v.category, doc_date: v.doc_date || null, vendor_id: v.vendor_id || null, notes: v.notes || null };
      if (doc) await updateDoc(doc.id, row, assetIds, [...chosen]);
      else await uploadDoc(form.elements.file.files[0], row, [...chosen]);
      toast(doc ? 'נשמר ✔' : 'המסמך הועלה ✔');
      route();
    },
  });

  const form = $('#modalRoot form');
  if (!doc) {
    form.elements.file.accept = DOC_ACCEPT;
    // שם הקובץ הוא הצעה ראשונה לשם המסמך
    form.elements.file.onchange = e => {
      const name = e.target.files[0]?.name;
      if (name && !form.elements.title.value) form.elements.title.value = name.replace(/\.[^.]+$/, '');
    };
  }
  $('.actions', form).insertAdjacentHTML('beforebegin', '<div id="docTargets"></div>');
  itemPicker($('#docTargets'), data, sites, chosen);

  if (doc) addDeleteButton(async () => {
    const n = assetIds.length;
    if (!await confirmBox('מחיקת מסמך', `למחוק את "${doc.title}"${n > 1 ? ` מכל ${n} הפריטים` : ''}? הקובץ עצמו יימחק ואי אפשר לבטל.`)) return;
    await q(sb.from('documents').delete().eq('id', doc.id));
    const { error } = await sb.storage.from(DOC_BUCKET).remove([doc.storage_path]);
    if (error) console.error(error);
    toast('המסמך נמחק');
    route();
  });
}

async function uploadDoc(file, row, assetIds) {
  const ext = (file.name.match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? '').toLowerCase();
  const mime = file.type || DOC_MIME[ext] || '';
  const fail = msg => { toast(msg, 'error'); throw new Error(msg); };
  if (!mime.startsWith('image/') && !Object.values(DOC_MIME).includes(mime)) fail('אפשר להעלות תמונה, PDF, Word או Excel');
  if (file.size > APP_CONFIG.MAX_FILE_MB * 1024 * 1024) fail(`הקובץ גדול מדי. המקסימום הוא ${APP_CONFIG.MAX_FILE_MB}MB`);

  // שם הקובץ באחסון באנגלית בלבד; השם המקורי נשמר במסד
  const storage_path = `${currentUser.id}/${crypto.randomUUID()}${ext ? '.' + ext : ''}`;
  const bucket = sb.storage.from(DOC_BUCKET);
  const { error } = await bucket.upload(storage_path, file, { contentType: mime });
  if (error) fail('ההעלאה נכשלה: ' + error.message);

  let made;
  try {
    made = await q(sb.from('documents').insert({ ...row, storage_path, file_name: file.name, mime_type: mime, size_bytes: file.size }).select().single());
    await q(sb.from('document_assets').insert(assetIds.map(asset_id => ({ document_id: made.id, asset_id }))));
  } catch (err) {
    // לא משאירים קובץ או רישום חלקי
    if (made) await sb.from('documents').delete().eq('id', made.id);
    await bucket.remove([storage_path]);
    throw err;
  }
}

async function updateDoc(id, row, before, after) {
  const added = after.filter(a => !before.includes(a));
  const removed = before.filter(a => !after.includes(a));
  await q(sb.from('documents').update(row).eq('id', id));
  if (added.length) await q(sb.from('document_assets').upsert(
    added.map(asset_id => ({ document_id: id, asset_id })), { onConflict: 'document_id,asset_id' }));
  if (removed.length) await q(sb.from('document_assets').delete().eq('document_id', id).in('asset_id', removed));
}

// ---------- בחירת פריטים: מתחם, סוג תשתית, ואז סימון לפי בניין. הסימון נשמר גם כשמחליפים מתחם או סוג ----------
function itemPicker(root, data, sites, chosen) {
  const siteOf = i => data.buildings.find(b => b.id === i.building_id)?.site_id;
  const first = data.items.find(i => chosen.has(i.id)) ?? data.items[0];
  const inSite = id => data.items.filter(i => siteOf(i) === id);

  root.innerHTML = `
    <h3 class="copy-head">למה המסמך שייך?</h3>
    <label for="pickSite">מתחם</label>
    <select id="pickSite">${sites.map(s => `<option value="${s.id}" ${s.id === siteOf(first) ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
    <label for="pickType">סוג תשתית</label>
    <select id="pickType"></select>
    <div class="section-title"><span class="muted small" id="pickCount" aria-live="polite"></span>
      <button type="button" class="btn small" id="pickAll"></button></div>
    <div id="pickList"></div>`;

  const visible = () => inSite($('#pickSite').value).filter(i => (i.asset_type_id ?? '') === $('#pickType').value);
  const allChosen = list => list.length > 0 && list.every(i => chosen.has(i.id));
  const toggle = list => {
    const all = allChosen(list);
    list.forEach(i => all ? chosen.delete(i.id) : chosen.add(i.id));
    render();
  };

  // רק הסוגים שקיימים במתחם. הסוג שהמשתמש בחר נזכר גם אם הוא חסר במתחם אחד
  let wantedType = first.asset_type_id ?? '';
  const renderTypes = () => {
    const groups = groupByType(data.types, inSite($('#pickSite').value));
    $('#pickType').innerHTML = groups.map(g =>
      `<option value="${g.type.id}" ${g.type.id === wantedType ? 'selected' : ''}>${esc(g.type.name)} (${g.items.length})</option>`).join('')
      || '<option value="">אין תשתיות במתחם הזה</option>';
    render();
  };

  const render = () => {
    const list = visible();
    const buildings = data.buildings.filter(b => b.site_id === $('#pickSite').value);
    $('#pickList').innerHTML = buildings.map(b => {
      const here = list.filter(i => i.building_id === b.id);
      return `<div class="pick-building"><span class="copy-building">${esc(b.name)}</span>
          ${here.length > 1 ? `<button type="button" class="btn small" data-pick-building="${b.id}">${allChosen(here) ? 'ביטול הבניין' : 'כל הבניין'}</button>` : ''}</div>
        ${here.map(i => {
          const floor = data.floors.find(f => f.id === i.floor_id);
          return `<label class="check"><input type="checkbox" data-pick="${i.id}" ${chosen.has(i.id) ? 'checked' : ''}/>
            <span>${esc(i.name)} <span class="muted small">${esc(floor ? floorFull(floor) : GENERAL_LABEL)}</span></span></label>`;
        }).join('') || '<div class="muted small">אין כאן פריטים מהסוג הזה</div>'}`;
    }).join('') || '<div class="muted small">אין בניינים במתחם הזה</div>';
    $('#pickCount').textContent = !chosen.size ? 'עוד לא סומן כלום' : chosen.size === 1 ? 'סומן פריט אחד' : `סומנו ${chosen.size} פריטים`;
    $('#pickAll').hidden = !list.length;
    $('#pickAll').textContent = allChosen(list) ? 'ביטול כל המתחם' : 'כל המתחם';
  };

  $('#pickSite').onchange = renderTypes;
  $('#pickType').onchange = () => { wantedType = $('#pickType').value; render(); };
  $('#pickAll').onclick = () => toggle(visible());
  $('#pickList').onchange = e => {
    const id = e.target.dataset.pick;
    if (e.target.checked) chosen.add(id); else chosen.delete(id);
    render();
    $(`[data-pick="${id}"]`).focus();
  };
  $('#pickList').onclick = e => {
    const b = e.target.closest('[data-pick-building]')?.dataset.pickBuilding;
    if (b) toggle(visible().filter(i => i.building_id === b));
  };
  renderTypes();
}
