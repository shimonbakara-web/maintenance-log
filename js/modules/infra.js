// =====================================================================
// infra.js - בלוק תשתיות: רשימת סוגי התשתיות והנושאים, ולוגו לכל סוג
// =====================================================================

// הרשימה המוכנה: [שם, לוגו, שמות אחרים שנחשבים אותו דבר]
const READY_TYPES = [
  ['בינוי', 'hammer'],
  ['צבע', 'paint'],
  ['ריצוף וחיפוי', 'layout-grid'],
  ['איטום ורטיבות', 'umbrella'],
  ['חשמל', 'bolt'],
  ['ארון חשמל', 'circuit-switch-open', ['לוח חשמל']],
  ['תאורה', 'bulb'],
  ['תאורת חירום', 'lamp'],
  ['אינסטלציה', 'bath'],
  ['ביוב וניקוז', 'ripple'],
  ['דלתות', 'door'],
  ['מעליות', 'elevator', ['מעלית']],
  ['גילוי אש', 'alarm-smoke', ['מערכת גילוי אש']],
  ['כיבוי אש', 'fire-extinguisher', ['מערכת כיבוי אש']],
  ['אינטרקום', 'phone-call'],
  ['מצלמות אבטחה', 'device-cctv'],
  ['אוורור ומפוחים', 'propeller'],
  ['גינון', 'plant-2'],
  ['מזרקה', 'fountain'],
  ['חדרי פחים', 'trash'],
  ['ניקיון', 'spray'],
  ['הדברה', 'bug'],
  ['חניונים', 'parking'],
  ['שערים ומחסומים', 'barrier-block'],
  ['שילוט', 'sign-right'],
  ['נגישות', 'wheelchair'],
  ['בטיחות ומפגעים', 'alert-triangle'],
  ['משאבות מים', 'engine', ['משאבת מים']],
  ['מאגרי מים', 'cylinder', ['מאגר מים']],
  ['גנרטורים', 'battery-charging', ['גנרטור']],
  ['תיבות דואר', 'mailbox'],
  ['גגות', 'home-up'],
  ['יציאה לגג', 'door-exit'],
  ['מערכות גז', 'flask'],
  ['רחבות ושבילים', 'walk'],
  ['גדרות ומעקות', 'fence'],
  ['חדרי מדרגות', 'stairs'],
  ['לובי ושטחים משותפים', 'sofa'],
  ['מחסנים', 'package'],
  ['חדר מועדון', 'users'],
  ['מרפסת', 'building-arch'],
  ['מטרדי רעש', 'volume'],
  ['מפגעי ריח', 'mood-sick'],
  ['תחזוקה כללית', 'tools'],
  ['אחר', 'dots'],
];

async function screenInfra() {
  setPage({ title: 'תשתיות', back: '#/' });
  const [types, items] = await Promise.all([
    q(sb.from('asset_types').select('*')),
    q(sb.from('assets').select('asset_type_id,status')),
  ]);
  types.sort(byHebrew);
  const itemsOf = id => items.filter(i => i.asset_type_id === id);

  const existing = new Set(types.map(t => normHe(t.name)));
  const missing = READY_TYPES.filter(([name, , same = []]) => ![name, ...same].some(n => existing.has(normHe(n))));

  app().innerHTML = `
    <div class="toolbar">
      <div class="grow muted">${types.length} סוגים</div>
      <button class="btn primary" data-act="addType">+ סוג חדש</button>
    </div>
    ${missing.length ? `<div class="card">
      <div class="title">רשימה מוכנה</div>
      <div class="sub">נושאים מהרשימה שעוד לא אצלך: ${missing.length}. מה שכבר קיים לא ישתנה.</div>
      <div class="actions"><button class="btn small" data-act="addReady">הוספה לרשימה שלי</button></div>
    </div>` : ''}
    ${types.length ? `
      <input class="search" id="typeSearch" type="search" placeholder="חיפוש" aria-label="חיפוש סוג" />
      <div class="type-grid">${types.map(t => typeTile(t, itemsOf(t.id))).join('')}</div>
      <div class="muted small" id="noTypes" hidden>לא נמצא סוג כזה</div>`
    : emptyBox('🧰', 'עדיין אין סוגים.<br>אפשר להוסיף את הרשימה המוכנה, או סוג משלך.')}`;

  if (types.length) bindTypeSearch($('#typeSearch'), app(), $('#noTypes'));

  bindActions({
    addType: () => openTypeForm({
      title: 'סוג חדש',
      onSubmit: async v => {
        checkTypeName(types, v.name);
        await q(sb.from('asset_types').insert({ name: v.name, icon: v.icon }));
        toast('הסוג נוסף ✔');
        route();
      },
    }),

    addReady: async (_, btn) => {
      btn.disabled = true;
      try {
        await q(sb.from('asset_types').insert(missing.map(([name, icon]) => ({ name, icon }))));
        toast('הרשימה עודכנה ✔');
        route();
      } catch { btn.disabled = false; }
    },

    openType: id => { location.hash = `#/type/${id}`; },
  });
}

// ריבוע של סוג: לוגו, שם, ואם יש פריטים גם המספר שלהם וצבע לפי הסטטוס החמור ביותר
const typeTile = (t, items = []) => `
  <button type="button" class="type-tile ${items.length ? `st-${worstStatus(items)[1]}` : ''}" data-act="openType" data-id="${t.id}" data-name="${esc(normHe(t.name))}">
    ${items.length ? `<b class="tile-count" title="${worstStatus(items)[2]}">${items.length}</b>` : ''}${iconHtml(typeIcon(t))}<span>${esc(t.name)}</span>
  </button>`;

// סינון הריבועים שבתוך root לפי שדה החיפוש
function bindTypeSearch(input, root, noneEl) {
  input.oninput = () => {
    const text = normHe(input.value);
    let shown = 0;
    for (const el of $$('.type-tile', root)) {
      el.hidden = !el.dataset.name.includes(text);
      if (!el.hidden) shown++;
    }
    noneEl.hidden = shown > 0;
  };
}

function checkTypeName(types, name, id) {
  if (types.some(t => t.id !== id && normHe(t.name) === normHe(name))) {
    toast('כבר יש סוג בשם הזה', 'error');
    throw new Error('duplicate');
  }
}

// עריכה ומחיקה של סוג, מתוך המסך שלו
function editType(t, types, itemCount) {
  openTypeForm({
    title: 'עריכת סוג',
    type: t,
    onSubmit: async v => {
      checkTypeName(types, v.name, t.id);
      await q(sb.from('asset_types').update({ name: v.name, icon: v.icon }).eq('id', t.id));
      toast('נשמר ✔');
      route();
    },
    onDelete: async () => {
      if (itemCount) return toast(`אי אפשר למחוק: רשומים ${itemCount} פריטים מהסוג הזה. קודם צריך למחוק אותם.`, 'error');
      // מחיקת סוג מוחקת במסד גם את תבניות הבדיקה שלו, אז אומרים את זה מראש
      const inspections = await q(sb.from('inspection_types').select('name').eq('asset_type_id', t.id));
      const extra = inspections.length ? ` יימחקו גם סוגי הבדיקה שלו: ${inspections.map(i => i.name).join(', ')}.` : '';
      if (!await confirmBox('מחיקת סוג', `למחוק את "${t.name}"?${extra} אי אפשר לבטל.`)) return;
      await q(sb.from('asset_types').delete().eq('id', t.id));
      toast('הסוג נמחק');
      location.hash = '#/infra';
    },
  });
}

// טופס סוג: שם + בחירת לוגו. כל עוד לא בחרת לוגו בעצמך, הוא מתעדכן לפי השם
function openTypeForm({ title, type, onSubmit, onDelete }) {
  let icon = type ? typeIcon(type) : ICON_FALLBACK;
  let picked = !!type;

  openForm({
    title,
    fields: [
      { name: 'name', label: 'שם', required: true, value: type?.name, placeholder: 'לדוגמה: ארון חשמל' },
      { name: 'icon', label: 'לוגו', type: 'hidden', value: icon },
    ],
    onSubmit,
  });

  const form = $('#modalRoot form');
  const nameInput = form.elements.name;
  form.elements.icon.insertAdjacentHTML('afterend', `
    <div class="icon-current"><span id="iconNow"></span><span class="muted small" id="iconNote" aria-live="polite"></span></div>
    <div class="icon-grid" id="iconSuggest"></div>
    <label for="iconSearch">חיפוש בכל הלוגואים</label>
    <input id="iconSearch" type="search" placeholder="לדוגמה: מים, דלת, גינה" />
    <div class="icon-grid icon-all" id="iconAll"></div>`);

  const buttons = icons => icons.map(i => `
    <button type="button" data-icon="${i}" class="${i === icon ? 'active' : ''}" aria-pressed="${i === icon}"
      aria-label="${esc(ICON_LIBRARY.find(x => x.icon === i)?.words[0] ?? 'כללי')}">${iconHtml(i)}</button>`).join('');

  const allIcons = [...ICON_LIBRARY.map(x => x.icon), ICON_FALLBACK];
  const render = () => {
    const suggested = suggestIcons(nameInput.value).slice(0, 6);
    if (!picked) icon = suggested[0] ?? ICON_FALLBACK;
    form.elements.icon.value = icon;
    $('#iconNow').innerHTML = iconHtml(icon);
    $('#iconNote').textContent = picked ? 'הלוגו שנבחר'
      : suggested.length ? 'הותאם לפי השם. אפשר לבחור אחר.'
      : nameInput.value.trim() ? 'לא זיהיתי לוגו לשם הזה. אפשר לבחור מהרשימה.' : 'הלוגו יותאם כשתכתוב שם';
    $('#iconSuggest').innerHTML = buttons(suggested);
    const text = $('#iconSearch').value;
    const found = suggestIcons(text);
    $('#iconAll').innerHTML = !text.trim() ? buttons(allIcons)
      : found.length ? buttons(found) : '<span class="muted small">לא נמצא לוגו מתאים</span>';
  };

  nameInput.addEventListener('input', render);
  $('#iconSearch').addEventListener('input', render);
  $('#iconSearch').addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
  form.addEventListener('click', e => {
    const btn = e.target.closest('[data-icon]');
    if (!btn) return;
    icon = btn.dataset.icon;
    picked = true;
    render();
  });

  if (onDelete) {
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn danger';
    del.textContent = 'מחיקה';
    del.onclick = onDelete;
    $('.actions', form).appendChild(del);
  }
  render();
}
