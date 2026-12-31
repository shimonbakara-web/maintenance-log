// =====================================================================
// idcard.js - תעודת זהות של פריט: פרטים קבועים, תאריכים ותוקף, חברות
// =====================================================================

const WARN_DAYS = 30; // כמה ימים לפני שהתוקף נגמר מתחילים להדגיש

const fmtDate = d => d ? d.split('-').reverse().map(Number).join('.') : '';

// כמה ימים נשארו עד התאריך (שלילי = עבר)
function daysLeft(date) {
  const [y, m, d] = date.split('-').map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

// תווית תוקף: ירוק, כתום כשקרוב, אדום כשעבר
function validityBadge(date) {
  const n = daysLeft(date);
  const days = x => x === 1 ? 'יום אחד' : `${x} ימים`;
  if (n < 0) return `<span class="badge red">התוקף פג לפני ${days(-n)}</span>`;
  if (n === 0) return '<span class="badge red">התוקף נגמר היום</span>';
  return `<span class="badge ${n <= WARN_DAYS ? 'orange' : 'green'}">${n === 1 ? 'נשאר' : 'נשארו'} ${days(n)}</span>`;
}

const newestFirst = (a, b) => b.event_date.localeCompare(a.event_date) || String(b.created_at).localeCompare(String(a.created_at));

// לרשימות: תווית רק כשתוקף של בדיקה קרוב או עבר. קובע רק הרישום האחרון של כל בדיקה
function expiryNote(events, itemId) {
  const seen = new Set();
  let worst = null;
  for (const e of events.filter(x => x.asset_id === itemId).sort(newestFirst)) {
    if (seen.has(e.field_id)) continue;
    seen.add(e.field_id);
    if (e.valid_until && daysLeft(e.valid_until) <= WARN_DAYS && (!worst || e.valid_until < worst)) worst = e.valid_until;
  }
  return worst ? validityBadge(worst) : '';
}

const phoneLink = phone => phone
  ? `<a class="phone" href="tel:${esc(phone.replace(/[^\d+*#]/g, ''))}">📞 <span dir="ltr">${esc(phone)}</span></a>` : '';

// לאן חוזרים מתעודת הזהות: לקומה או לסוג, לפי המקום שממנו נכנסנו
let itemBack = null;

async function screenItem(id) {
  if (/^#\/(floor|general|type)\//.test(lastPath ?? '')) itemBack = lastPath;

  const [item] = await q(sb.from('assets').select('*').eq('id', id));
  if (!item) { location.hash = itemBack ?? '#/'; return; }
  const data = await loadPlaces();
  const type = typeOf(data.types, item);
  if (type.id) await ensureFields(type);

  const [allFields, values, events, links, vendors, contacts, { docs: allDocs, links: docLinks }] = await Promise.all([
    q(sb.from('type_fields').select('*').order('position').order('created_at')),
    q(sb.from('asset_values').select('*').eq('asset_id', id)),
    q(sb.from('asset_events').select('*').eq('asset_id', id)),
    q(sb.from('asset_vendors').select('*').eq('asset_id', id).order('created_at')),
    q(sb.from('vendors').select('*')),
    q(sb.from('contacts').select('*')),
    loadDocs(),
  ]);
  vendors.sort(byHebrew);
  contacts.sort(byHebrew);
  const docs = allDocs.filter(d => assetIdsOf(docLinks, d.id).includes(id));
  const docSub = d => {
    const n = assetIdsOf(docLinks, d.id).length;
    return esc([vendors.find(v => v.id === d.vendor_id)?.name, n > 1 ? `משותף ל-${n} פריטים` : ''].filter(Boolean).join(' · '));
  };

  const fields = allFields.filter(f => f.asset_id === id || (type.id && f.type_id === type.id));
  const fixed = fields.filter(f => f.kind === 'text' || f.kind === 'date');
  const dated = fields.filter(f => f.kind === 'event' || f.kind === 'check');
  const valueOf = f => values.find(v => v.field_id === f.id)?.value ?? '';
  const eventsOf = f => events.filter(e => e.field_id === f.id).sort(newestFirst);

  const building = data.buildings.find(b => b.id === item.building_id);
  const floor = data.floors.find(f => f.id === item.floor_id);
  setPage({ title: item.name, back: itemBack ?? (floor ? `#/floor/${floor.id}` : `#/general/${item.building_id}`) });

  // היסטוריה: כל הרישומים חוץ מהאחרון של כל שדה (שמוצג למעלה), מהחדש לישן
  const history = dated.flatMap(f => eventsOf(f).slice(1).map(e => ({ ...e, label: f.label }))).sort(newestFirst);
  const HISTORY_SHOWN = 5;

  const eventLine = e => `
    <div class="event-line">
      <div class="grow">
        ${e.label ? `<div class="small muted">${esc(e.label)}</div>` : ''}
        <b>${fmtDate(e.event_date)}</b>${e.note ? ` · ${esc(e.note)}` : ''}
        ${e.valid_until ? `<div class="muted small">בתוקף עד ${fmtDate(e.valid_until)}</div>` : ''}
      </div>
      <button class="btn small" data-act="editEvent" data-id="${e.id}" aria-label="עריכת הרישום">✎</button>
    </div>`;

  app().innerHTML = `
    <div class="card item-card">
      <button class="status-btn st-${statusOf(item)[1]}" data-act="setStatus"
        aria-label="שינוי סטטוס, עכשיו: ${statusOf(item)[2]}">${iconHtml(typeIcon(type))}<span>${statusOf(item)[2]}</span></button>
      <div class="grow">
        <span class="title">${esc(type.name)}</span>
        <span class="sub">${esc(building?.name)} · ${esc(floor ? floorFull(floor) : GENERAL_LABEL)}</span>
        ${item.notes ? `<span class="sub">${esc(item.notes)}</span>` : ''}
      </div>
      <button class="btn small" data-act="editItem" aria-label="עריכת שם, מיקום והערות">✎</button>
    </div>

    <div class="section-title"><h2>פרטים</h2>
      ${fixed.length ? '<button class="btn small" data-act="editDetails">✎ עדכון</button>' : ''}</div>
    ${fixed.length ? `<div class="card"><dl class="detail-list">${fixed.map(f => {
      const v = valueOf(f);
      return `<dt>${esc(f.label)}</dt><dd>${v ? esc(f.kind === 'date' ? fmtDate(v) : v) : '<span class="muted">–</span>'}</dd>`;
    }).join('')}</dl></div>` : '<div class="muted small">אין שדות</div>'}

    ${dated.length ? `<div class="section-title"><h2>תאריכים</h2></div>
    ${dated.map(f => {
      const [last] = eventsOf(f);
      return `<div class="card">
        <div class="card-row">
          <div class="grow"><span class="title">${esc(f.label)}</span> ${last?.valid_until ? validityBadge(last.valid_until) : ''}</div>
          <button class="btn small" data-act="addEvent" data-id="${f.id}">+ רישום</button>
        </div>
        ${last ? eventLine(last) : '<div class="muted small">עוד לא נרשם</div>'}
      </div>`;
    }).join('')}` : ''}

    <div class="section-title"><h2>חברות ואנשי קשר</h2>
      <button class="btn small" data-act="addLink">+ הוספה</button></div>
    ${links.map(l => {
      const v = vendors.find(x => x.id === l.vendor_id);
      const c = contacts.find(x => x.id === l.contact_id);
      return `<div class="card"><div class="card-row">
        <div class="grow">
          ${l.role ? `<span class="badge">${esc(l.role)}</span>` : ''}
          <div class="title">${esc(v?.name)}</div>
          ${v?.phone ? `<div>${phoneLink(v.phone)}</div>` : ''}
          ${c ? `<div>${esc(c.name)}${c.role ? ` <span class="muted small">${esc(c.role)}</span>` : ''} ${phoneLink(c.phone)}</div>` : ''}
        </div>
        <button class="btn small" data-act="editLink" data-id="${l.id}" aria-label="עריכת החברה בפריט הזה">✎</button>
      </div></div>`;
    }).join('') || '<div class="muted small">עוד לא נוספה חברה</div>'}

    <div class="section-title"><h2>מסמכים ${docs.length ? `<span class="muted small">(${docs.length})</span>` : ''}</h2>
      <button class="btn small" data-act="addDoc">+ הוספה</button></div>
    ${docs.length ? `<div class="card history">${docs.map(d => docRow(d, docSub(d))).join('')}</div>`
      : '<div class="muted small">עוד לא נוספו מסמכים</div>'}

    <div class="actions" style="margin-top:24px">
      ${type.id ? '<button class="btn primary" data-act="copyCard">⧉ שכפול לפריטים אחרים</button>' : ''}
      <button class="btn" data-act="addField">+ שדה חדש</button>
      ${fields.length ? '<button class="btn" data-act="manageFields">עריכת שדות</button>' : ''}
    </div>

    ${dated.length ? `<div class="section-title"><h2>היסטוריה ${history.length ? `<span class="muted small">(${history.length})</span>` : ''}</h2></div>
    ${history.length ? `<div class="card history">
      ${history.slice(0, HISTORY_SHOWN).map(eventLine).join('')}
      ${history.length > HISTORY_SHOWN ? `<details class="older"><summary>הצגת עוד ${history.length - HISTORY_SHOWN}</summary>
        ${history.slice(HISTORY_SHOWN).map(eventLine).join('')}</details>` : ''}
    </div>` : '<div class="muted small">כשתוסיף רישום חדש, הקודם יעבור לכאן</div>'}` : ''}`;

  bindActions({
    setStatus: () => openStatusPicker(item),
    editItem: () => openItemForm(data, { item }),

    editDetails: () => openForm({
      title: `פרטים: ${item.name}`,
      fields: fixed.map(f => ({ name: f.id, label: f.label, type: f.kind === 'date' ? 'date' : 'text', value: valueOf(f) })),
      onSubmit: async v => {
        await q(sb.from('asset_values').upsert(
          fixed.map(f => ({ asset_id: id, field_id: f.id, value: v[f.id] || null })), { onConflict: 'asset_id,field_id' }));
        toast('נשמר ✔');
        route();
      },
    }),

    addEvent: fid => openEventForm(item, fields.find(f => f.id === fid)),
    editEvent: eid => {
      const e = events.find(x => x.id === eid);
      openEventForm(item, fields.find(f => f.id === e.field_id), e);
    },
    addLink: () => openLinkForm(item, vendors, contacts),
    editLink: lid => openLinkForm(item, vendors, contacts, links.find(l => l.id === lid)),
    addDoc: () => openDocForm(data, vendors, [id]),
    openDoc: did => openDoc(docs.find(d => d.id === did)),
    editDoc: did => openDocForm(data, vendors, assetIdsOf(docLinks, did), docs.find(d => d.id === did)),
    // שדות שקיימים רק בפריט הזה לא משוכפלים
    copyCard: () => openCopyForm(item, type, data, {
      fixed: fixed.filter(f => f.type_id && valueOf(f)).map(field => ({ field, value: valueOf(field) })),
      dated: dated.filter(f => f.type_id && eventsOf(f).length).map(field => ({ field, event: eventsOf(field)[0] })),
      links: links.map(link => ({ link, label: [vendors.find(v => v.id === link.vendor_id)?.name, link.role].filter(Boolean).join(' · ') })),
    }),
    addField: () => openFieldForm(item, type, fields),
    manageFields: () => openFieldList(item, type, fields),
  });
}

// ---------- רישום עם תאריך (ביקור, טיפול, בדיקה) ----------
function openEventForm(item, field, event) {
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  openForm({
    title: `${field.label}: ${item.name}`,
    fields: [
      { name: 'event_date', label: 'תאריך', type: 'date', required: true, value: event ? event.event_date : today },
      ...(field.kind === 'check' ? [{ name: 'valid_until', label: 'בתוקף עד', type: 'date', value: event?.valid_until,
        hint: `נדגיש ${WARN_DAYS} ימים לפני שהתוקף נגמר` }] : []),
      { name: 'note', label: 'פירוט', type: 'textarea', value: event?.note, placeholder: 'לדוגמה: מי היה, מה נעשה, איזה חלק הוחלף' },
    ],
    onSubmit: async v => {
      if (v.valid_until && v.valid_until < v.event_date) { toast('התוקף לא יכול להיות לפני התאריך', 'error'); throw new Error('dates'); }
      const row = { event_date: v.event_date, valid_until: v.valid_until || null, note: v.note || null };
      if (event) await q(sb.from('asset_events').update(row).eq('id', event.id));
      else await q(sb.from('asset_events').insert({ ...row, asset_id: item.id, field_id: field.id }));
      toast('נשמר ✔');
      route();
    },
  });
  if (event) addDeleteButton(async () => {
    if (!await confirmBox('מחיקת רישום', `למחוק את הרישום מ-${fmtDate(event.event_date)}? אי אפשר לבטל.`)) return;
    await q(sb.from('asset_events').delete().eq('id', event.id));
    toast('הרישום נמחק');
    route();
  });
}

// ---------- שדות: הוספה, שינוי שם, מחיקה ----------
function openFieldForm(item, type, fields, field) {
  openForm({
    title: field ? 'עריכת שדה' : 'שדה חדש',
    intro: !field ? '' : field.asset_id ? 'השדה הזה קיים רק בפריט הזה.' : `השינוי יחול על כל הפריטים מסוג "${esc(type.name)}".`,
    fields: [
      { name: 'label', label: 'שם השדה', required: true, value: field?.label, placeholder: 'לדוגמה: מספר תחנות' },
      ...(field ? [] : [
        { name: 'kind', label: 'מה רושמים בו?', type: 'select', options: FIELD_KINDS },
        ...(type.id ? [{ name: 'only', label: `רק לפריט הזה (בלי סימון: לכל הפריטים מסוג "${type.name}")`, type: 'checkbox' }] : []),
      ]),
    ],
    onSubmit: async v => {
      if (fields.some(f => f !== field && normHe(f.label) === normHe(v.label))) { toast('כבר יש שדה בשם הזה', 'error'); throw new Error('duplicate'); }
      if (field) await q(sb.from('type_fields').update({ label: v.label }).eq('id', field.id));
      else {
        const owner = !type.id || v.only ? { asset_id: item.id } : { type_id: type.id };
        await q(sb.from('type_fields').insert({ ...owner, label: v.label, kind: v.kind, position: Math.max(-1, ...fields.map(f => f.position)) + 1 }));
      }
      toast('נשמר ✔');
      route();
    },
  });
  if (field) addDeleteButton(async () => {
    const [vals, evs] = await Promise.all([
      q(sb.from('asset_values').select('asset_id,value').eq('field_id', field.id)),
      q(sb.from('asset_events').select('id').eq('field_id', field.id)),
    ]);
    const n = vals.filter(v => v.value).length + evs.length;
    const where = field.asset_id ? '' : ` מכל הפריטים מסוג "${type.name}"`;
    if (!await confirmBox('מחיקת שדה', `למחוק את השדה "${field.label}"${where}?${n ? ` יימחק גם מה שנרשם בו (${n} רישומים).` : ''} אי אפשר לבטל.`)) return;
    await q(sb.from('type_fields').delete().eq('id', field.id));
    toast('השדה נמחק');
    route();
  });
}

function openFieldList(item, type, fields) {
  openForm({ title: 'עריכת שדות', intro: 'לחיצה על שדה משנה את שמו או מוחקת אותו.', fields: [], onSubmit: async () => {} });
  const form = $('#modalRoot form');
  form.onsubmit = e => e.preventDefault();
  $('button[type=submit]', form).remove();
  $('.actions', form).insertAdjacentHTML('beforebegin', `<div class="field-list">${fields.map(f => `
    <button type="button" class="btn" data-field="${f.id}">${esc(f.label)}${f.asset_id ? ' <span class="badge">רק כאן</span>' : ''}</button>`).join('')}</div>`);
  $('.field-list', form).onclick = e => {
    const btn = e.target.closest('[data-field]');
    if (btn) openFieldForm(item, type, fields, fields.find(f => f.id === btn.dataset.field));
  };
}

// כפתור מחיקה בחלון הפתוח
function addDeleteButton(onClick, label = 'מחיקה') {
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'btn danger';
  del.textContent = label;
  del.onclick = onClick;
  $('#modalRoot .actions').appendChild(del);
}
