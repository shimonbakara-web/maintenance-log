// =====================================================================
// items.js - בלוק פריטים: כל פריט הוא סוג תשתית + בניין + קומה.
// אותו פריט נגיש משני כיוונים: ממסך הקומה וממסך סוג התשתית.
// =====================================================================

const GENERAL_LABEL = 'כללי לבניין';

// שם יחיד לפריט, כשהסוג עצמו רשום ברבים
const SINGULAR = {
  'מעליות': 'מעלית', 'משאבות מים': 'משאבת מים', 'מאגרי מים': 'מאגר מים', 'גנרטורים': 'גנרטור',
  'דלתות': 'דלת', 'מחסנים': 'מחסן', 'חניונים': 'חניון', 'חדרי פחים': 'חדר פחים', 'גגות': 'גג',
  'חדרי מדרגות': 'חדר מדרגות', 'מצלמות אבטחה': 'מצלמת אבטחה', 'שערים ומחסומים': 'שער', 'מערכות גז': 'מערכת גז',
};

// סטטוס ידני, מהתקין לחמור: [ערך במסד, צבע, שם]
const STATUSES = [
  ['active', 'green', 'תקין'],
  ['inactive', 'gray', 'מושבת'],
  ['note', 'purple', 'הערה מיוחדת'],
  ['in_progress', 'blue', 'בטיפול'],
  ['attention', 'yellow', 'דורש תשומת לב'],
  ['faulty', 'red', 'תקלה'],
];
// סטטוסים שבבחירה שלהם נפתח גם חלון לכתיבת הערה
const STATUS_NOTES = {
  note: { label: 'מה חשוב לדעת?', required: true },
  in_progress: { label: 'מה קורה עם זה?', placeholder: 'לדוגמה: הוזמן טכנאי, מחכים לחלק' },
};
const statusOf = item => STATUSES.find(s => s[0] === item.status) ?? STATUSES[0];
// קבוצת פריטים מקבלת את הסטטוס החמור ביותר שיש בה
const worstStatus = items => STATUSES[Math.max(0, ...items.map(i => STATUSES.indexOf(statusOf(i))))];

const byHebrew = (a, b) => a.name.localeCompare(b.name, 'he', { numeric: true });
// \u200E שומר על המינוס של "-1" בצד הנכון בתוך טקסט עברי
const floorFull = f => hasNumber(f) && f.name ? `\u200E${f.number} · ${f.name}` : floorLabel(f);

// כל מה שצריך כדי להציג פריטים ולבחור להם מיקום
async function loadPlaces() {
  const [types, buildings, floors, items] = await Promise.all([
    q(sb.from('asset_types').select('*')),
    q(sb.from('buildings').select('*').order('created_at')),
    q(sb.from('floors').select('*').order('level', { ascending: false })), // מלמעלה למטה
    q(sb.from('assets').select('*')),
  ]);
  types.sort(byHebrew);
  items.sort(byHebrew);
  return { types, buildings, floors, items };
}

const typeOf = (types, item) => types.find(t => t.id === item.asset_type_id) ?? { id: '', name: 'בלי סוג', icon: ICON_FALLBACK };

// קיבוץ פריטים לפי סוג, לפי סדר הא"ב
function groupByType(types, items) {
  const groups = new Map();
  for (const it of items) {
    const t = typeOf(types, it);
    if (!groups.has(t.id)) groups.set(t.id, { type: t, items: [] });
    groups.get(t.id).items.push(it);
  }
  return [...groups.values()].sort((a, b) => byHebrew(a.type, b.type));
}

// שורת לוגואים קטנה: לוגו אחד לכל סוג, ומספר אם יש יותר מאחד
function iconChips(types, items) {
  return `<div class="chips">${groupByType(types, items).map(g => `
    <span class="chip st-${worstStatus(g.items)[1]}" title="${worstStatus(g.items)[2]}">${iconHtml(typeIcon(g.type))}<span>${esc(g.type.name)}${g.items.length > 1 ? ` <b>${g.items.length}</b>` : ''}</span></span>`).join('')}</div>`;
}

const itemCard = (it, icon, sub) => `
  <div class="card item-card">
    <button class="status-btn st-${statusOf(it)[1]}" data-act="setStatus" data-id="${it.id}"
      aria-label="שינוי סטטוס של ${esc(it.name)}, עכשיו: ${statusOf(it)[2]}">${iconHtml(icon)}<span>${statusOf(it)[2]}</span></button>
    <button class="item-main" data-act="editItem" data-id="${it.id}">
      <span class="grow"><span class="title">${esc(it.name)}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span>
      <span class="muted">✎</span>
    </button>
  </div>`;

// כפתורי הסטטוסים: קוביית צבע ושם, על רקע באותו צבע
const statusButtons = current => STATUSES.map(([value, color, label]) => `
  <button type="button" class="st-${color}" data-status="${value}" aria-pressed="${value === current}">
    <span class="swatch" aria-hidden="true"></span><span>${label}</span></button>`).join('');

// שינוי סטטוס מהיר:לחיצה על הלוגו, ואז על הצבע
function openStatusPicker(item) {
  openForm({ title: item.name, fields: [], onSubmit: async () => {} });
  const form = $('#modalRoot form');
  form.onsubmit = e => e.preventDefault();
  $('button[type=submit]', form).remove();
  $('.actions', form).insertAdjacentHTML('beforebegin', `<div class="status-list">${statusButtons(statusOf(item)[0])}</div>`);
  $('.status-list', form).onclick = async e => {
    const btn = e.target.closest('[data-status]');
    if (!btn) return;
    if (STATUS_NOTES[btn.dataset.status]) return openNoteForm(item, btn.dataset.status);
    $$('.status-list button', form).forEach(b => { b.disabled = true; });
    try {
      await q(sb.from('assets').update({ status: btn.dataset.status }).eq('id', item.id));
      toast('הסטטוס עודכן ✔');
      route();
    } catch { $$('.status-list button', form).forEach(b => { b.disabled = false; }); }
  };
}

// סטטוס יחד עם הטקסט שמסביר אותו
function openNoteForm(item, status) {
  openForm({
    title: `${STATUSES.find(s => s[0] === status)[2]}: ${item.name}`,
    fields: [{ name: 'notes', type: 'textarea', value: item.notes, ...STATUS_NOTES[status] }],
    onSubmit: async v => {
      await q(sb.from('assets').update({ status, notes: v.notes || null }).eq('id', item.id));
      toast('הסטטוס עודכן ✔');
      route();
    },
  });
}

// ---------- מסך קומה (או "כללי לבניין" כשאין קומה) ----------
async function screenPlace(buildingId, floorId) {
  const data = await loadPlaces();
  const { types, buildings, floors, items } = data;
  const floor = floorId ? floors.find(f => f.id === floorId) : null;
  const building = buildings.find(b => b.id === (floor ? floor.building_id : buildingId));
  if (!building || (floorId && !floor)) { location.hash = '#/'; return; }

  setPage({ title: `${building.name} · ${floor ? floorFull(floor) : GENERAL_LABEL}`, back: `#/building/${building.id}` });
  const here = items.filter(i => i.building_id === building.id && i.floor_id === (floor?.id ?? null));

  app().innerHTML = `
    ${floor?.notes ? `<div class="muted" style="margin-bottom:10px">${esc(floor.notes)}</div>` : ''}
    ${floor ? '' : '<div class="muted small" style="margin-bottom:10px">תשתיות ששייכות לבניין כולו ולא לקומה אחת</div>'}
    ${here.length ? groupByType(types, here).map(g => `
      <div class="section-title"><h2>${esc(g.type.name)} <span class="muted small">(${g.items.length})</span></h2></div>
      ${g.items.map(it => itemCard(it, typeIcon(g.type), it.notes)).join('')}`).join('')
    : emptyBox('🧰', 'עדיין לא נוספו כאן תשתיות.')}
    <div class="actions"><button class="btn primary" data-act="addItem">+ הוספת תשתית</button></div>`;

  bindActions({
    addItem: () => pickType(types, type => openItemForm(data, { type, buildingId: building.id, floorId: floor?.id })),
    editItem: id => openItemForm(data, { item: items.find(i => i.id === id) }),
    setStatus: id => openStatusPicker(items.find(i => i.id === id)),
  });
}

// ---------- מסך סוג תשתית: כל הפריטים מהסוג, לפי בניין ----------
async function screenType(id) {
  const data = await loadPlaces();
  const { types, buildings, floors, items } = data;
  const type = types.find(t => t.id === id);
  if (!type) { location.hash = '#/infra'; return; }
  setPage({ title: type.name, back: '#/infra' });

  const mine = items.filter(i => i.asset_type_id === id);
  // לפי סדר הקומות בבניין, מלמעלה למטה, ו"כללי לבניין" ראשון
  const order = i => i.floor_id ? floors.findIndex(f => f.id === i.floor_id) : -1;
  const placeName = i => i.floor_id ? floorFull(floors.find(f => f.id === i.floor_id)) : GENERAL_LABEL;

  app().innerHTML = `
    <div class="toolbar">
      <span class="home-icon">${iconHtml(typeIcon(type))}</span>
      <div class="grow muted">${mine.length ? `סה"כ ${mine.length}` : ''}</div>
      <button class="btn small" data-act="editType">✎ עריכת הסוג</button>
    </div>
    ${buildings.length ? buildings.map(b => {
      const list = mine.filter(i => i.building_id === b.id).sort((x, y) => order(x) - order(y));
      return `<div class="section-title">
          <h2>${KIND_ICON[b.kind] ?? '🏢'} ${esc(b.name)} ${list.length ? `<span class="muted small">(${list.length})</span>` : ''}</h2>
          <button class="btn small" data-act="addItem" data-id="${b.id}">+ הוספה</button>
        </div>
        ${list.map(it => itemCard(it, typeIcon(type), [placeName(it), it.notes].filter(Boolean).join(' · '))).join('')
          || '<div class="muted small">אין עדיין</div>'}`;
    }).join('') : emptyBox('🏢', 'קודם צריך להוסיף בניין במסך הראשי.')}`;

  bindActions({
    addItem: buildingId => openItemForm(data, { type, buildingId }),
    editItem: itemId => openItemForm(data, { item: items.find(i => i.id === itemId) }),
    setStatus: itemId => openStatusPicker(items.find(i => i.id === itemId)),
    editType: () => editType(type, types, mine.length),
  });
}

// ---------- בחירת סוג לפי לוגו ----------
function pickType(types, onPick) {
  if (!types.length) { toast('קודם צריך להוסיף סוגים במסך תשתיות', 'error'); return; }
  openForm({ title: 'מה להוסיף?', fields: [], onSubmit: async () => {} });
  const form = $('#modalRoot form');
  $('button[type=submit]', form).remove();
  $('.actions', form).insertAdjacentHTML('beforebegin', `
    <input id="pickSearch" type="search" placeholder="חיפוש" aria-label="חיפוש סוג" />
    <div class="type-grid pick-grid">${types.map(t => typeTile(t)).join('')}</div>
    <div class="muted small" id="pickNone" hidden>לא נמצא. סוג חדש מוסיפים במסך תשתיות.</div>`);
  form.onsubmit = e => e.preventDefault();
  bindTypeSearch($('#pickSearch'), form, $('#pickNone'));
  form.addEventListener('click', e => {
    const tile = e.target.closest('.type-tile');
    if (tile) onPick(types.find(t => t.id === tile.dataset.id));
  });
}

// ---------- טופס פריט: הוספה (type + מיקום) או עריכה (item) ----------
function openItemForm({ types, buildings, floors, items }, { item, type, buildingId, floorId }) {
  const t = type ?? typeOf(types, item);
  const startBuilding = item?.building_id ?? buildingId;
  const startFloor = item ? item.floor_id : floorId;
  const floorOptions = bid => [['', `${GENERAL_LABEL} (לא בקומה אחת)`],
    ...floors.filter(f => f.building_id === bid).map(f => [f.id, floorFull(f)])];

  openForm({
    title: item ? 'עריכת פריט' : `הוספה: ${t.name}`,
    fields: [
      { name: 'name', label: 'שם', required: true, value: item?.name ?? SINGULAR[t.name] ?? t.name },
      ...(item ? [] : [{ name: 'count', label: 'כמה?', type: 'number', value: 1, required: true,
        hint: 'אם יש כמה, הם ימוספרו לבד. למשל: משאבה 1, משאבה 2.' }]),
      { name: 'building', label: 'בניין', type: 'select', value: startBuilding, options: buildings.map(b => [b.id, b.name]) },
      { name: 'floor', label: 'קומה', type: 'select', value: startFloor ?? '', options: floorOptions(startBuilding) },
      { name: 'status', label: 'סטטוס', type: 'select', value: item ? statusOf(item)[0] : 'active',
        options: STATUSES.map(([value, , label]) => [value, label]) },
      { name: 'notes', label: 'הערות', type: 'textarea', value: item?.notes },
    ],
    onSubmit: async v => {
      const row = { building_id: v.building, floor_id: v.floor || null, status: v.status, notes: v.notes || null };
      if (item) {
        await q(sb.from('assets').update({ ...row, name: v.name }).eq('id', item.id));
        toast('נשמר ✔');
      } else {
        const n = Number(v.count);
        if (!Number.isInteger(n) || n < 1 || n > 50) { toast('הכמות צריכה להיות בין 1 ל-50', 'error'); throw new Error('count'); }
        const names = nextNames(v.name, n, items.filter(i => i.building_id === v.building).map(i => i.name));
        await q(sb.from('assets').insert(names.map(name => ({ ...row, name, asset_type_id: t.id }))));
        toast(n > 1 ? `נוספו ${n} פריטים ✔` : 'הפריט נוסף ✔');
      }
      route();
    },
  });

  // החלפת בניין מחליפה את רשימת הקומות
  const form = $('#modalRoot form');
  form.elements.building.onchange = e => {
    form.elements.floor.innerHTML = floorOptions(e.target.value).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  };

  // במקום רשימה רגילה מציגים כפתורים צבעוניים. הרשימה נשארת מוסתרת ושומרת את הערך
  const statusSelect = form.elements.status;
  statusSelect.hidden = true;
  statusSelect.insertAdjacentHTML('afterend',
    `<div class="status-list two" role="group" aria-label="סטטוס">${statusButtons(statusSelect.value)}</div>`);
  $('.status-list', form).onclick = e => {
    const btn = e.target.closest('[data-status]');
    if (!btn) return;
    statusSelect.value = btn.dataset.status;
    $$('.status-list button', form).forEach(b => b.setAttribute('aria-pressed', b === btn));
  };

  if (item) {
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn danger';
    del.textContent = 'מחיקה';
    del.onclick = async () => {
      if (!await confirmBox('מחיקת פריט', `למחוק את "${item.name}"? אי אפשר לבטל.`)) return;
      await q(sb.from('assets').delete().eq('id', item.id));
      toast('הפריט נמחק');
      route();
    };
    $('.actions', form).appendChild(del);
  }
}

// שמות לפריטים חדשים: מספור רק כשיש יותר מאחד, או כשהשם כבר תפוס בבניין
function nextNames(base, count, taken) {
  if (count === 1 && !taken.includes(base)) return [base];
  const names = [];
  for (let i = 1; names.length < count; i++) {
    if (!taken.includes(`${base} ${i}`)) names.push(`${base} ${i}`);
  }
  return names;
}
