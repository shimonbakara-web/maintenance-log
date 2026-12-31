// =====================================================================
// copybuilding.js - העתקת קומות ותשתיות מבניין אחד לבניינים אחרים
// רק מוסיפים מה שחסר. שום קומה או פריט שכבר קיימים ביעד לא נמחקים ולא משתנים.
// =====================================================================

// חניון משותף לכמה בניינים, לכן הקומה עצמה לא מסומנת מראש
const isParking = f => /חניון|חניה/.test(f.name ?? '');

// הקומה המקבילה ביעד: קודם לפי שם (גג הוא גג גם אם המספר שונה), אחר כך לפי מספר
const matchFloor = (floors, f) =>
  (f.name && floors.find(x => x.name && normHe(x.name) === normHe(f.name)))
  || (hasNumber(f) && floors.find(x => x.number === f.number)) || null;

async function openBuildingCopy(source) {
  const [data, sites] = await Promise.all([loadPlaces(), q(sb.from('sites').select('*').order('created_at'))]);
  const floors = data.floors.filter(f => f.building_id === source.id); // מלמעלה למטה
  const items = data.items.filter(i => i.building_id === source.id);
  const others = data.buildings.filter(b => b.id !== source.id);
  const created = new Map(); // בניינים שכבר נוצרו בחלון הזה, למקרה שמנסים שוב אחרי תקלת רשת

  const count = (bid, list) => list.filter(x => x.building_id === bid).length;
  const have = b => {
    const f = count(b.id, data.floors), i = count(b.id, data.items);
    return f || i ? `כבר יש בו ${f} קומות ו-${i} פריטים, יתווסף רק מה שחסר` : 'ריק';
  };
  const groupRows = (list, floorId) => groupByType(data.types, list).map(g => `
    <label class="check sub-check"><input type="checkbox" data-group="${floorId}|${g.type.id}" checked/>
      <span>${esc(g.type.name)}${g.items.length > 1 ? ` <b>${g.items.length}</b>` : ''}</span></label>`).join('');
  const general = items.filter(i => !i.floor_id);

  openForm({
    title: `העתקה מ"${source.name}"`,
    intro: 'שום דבר שכבר קיים בבניינים לא יימחק ולא ישתנה.',
    fields: [],
    submitLabel: 'העתקה',
    onSubmit: async () => {
      const targets = $$('[data-target]:checked', form).map(el => others.find(b => b.id === el.dataset.target));
      const siteId = $('#newSite').value;
      const names = [...new Set($('#newNames').value.split(/[\n,]/).map(s => s.trim()).filter(Boolean))];
      const floorIds = new Set($$('[data-floor-pick]:checked', form).map(el => el.dataset.floorPick));
      const groups = new Set($$('[data-group]:checked', form).map(el => el.dataset.group));
      const pickedItems = items.filter(i => groups.has(`${i.floor_id ?? ''}|${typeOf(data.types, i).id}`));

      const fail = msg => { toast(msg, 'error'); throw new Error(msg); };
      if (!targets.length && !names.length) fail('צריך לסמן בניין או לכתוב שם של בניין חדש');
      if (!floorIds.size && !pickedItems.length) fail('לא סימנת מה להעתיק');
      const taken = names.find(n => data.buildings.some(b => b.site_id === siteId && normHe(b.name) === normHe(n)));
      if (taken) fail(`"${taken}" כבר קיים במתחם. אפשר לסמן אותו ברשימה`);

      for (const name of names) {
        const key = `${siteId}|${name}`;
        if (!created.has(key)) created.set(key, await q(sb.from('buildings').insert({ site_id: siteId, name, kind: 'building' }).select().single()));
        targets.push(created.get(key));
      }
      const total = { floors: 0, items: 0 };
      for (const t of targets) {
        const added = await copyIntoBuilding(t.id, floors, floorIds, pickedItems);
        total.floors += added.floors;
        total.items += added.items;
      }
      toast(`הועתק ל-${targets.length === 1 ? 'בניין אחד' : `${targets.length} בניינים`} ✔ נוספו ${total.floors} קומות ו-${total.items} פריטים`);
      route();
    },
  });

  const form = $('#modalRoot form');
  $('.actions', form).insertAdjacentHTML('beforebegin', `
    <h3 class="copy-head">לאן להעתיק?</h3>
    ${sites.map(s => {
      const here = others.filter(b => b.site_id === s.id);
      return here.length ? `<div class="copy-building">${esc(s.name)}</div>${here.map(b => `
        <label class="check"><input type="checkbox" data-target="${b.id}"/>
          <span>${esc(b.name)} <span class="muted small">${have(b)}</span></span></label>`).join('')}` : '';
    }).join('')}
    <label for="newNames">בניינים חדשים</label>
    <textarea id="newNames" placeholder="שם אחד בכל שורה, לדוגמה: בניין 24"></textarea>
    <label for="newSite">המתחם של הבניינים החדשים</label>
    <select id="newSite">${sites.map(s => `<option value="${s.id}" ${s.id === source.site_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>

    <h3 class="copy-head">מה להעתיק?</h3>
    ${general.length ? `<div class="copy-building">${GENERAL_LABEL}</div>${groupRows(general, '')}` : ''}
    ${floors.map(f => {
      const here = items.filter(i => i.floor_id === f.id);
      return `<label class="check"><input type="checkbox" data-floor-pick="${f.id}" ${isParking(f) ? '' : 'checked'}/> <b>${esc(floorFull(f))}</b></label>
        ${isParking(f) ? `<div class="muted small sub-check">החניון משותף, לכן הקומה לא מסומנת.${here.length ? ` מה שמסומן כאן יירשם בבניין החדש תחת "${GENERAL_LABEL}".` : ''}</div>` : ''}
        ${groupRows(here, f.id)}`;
    }).join('')}`);
}

// מעתיק לבניין אחד. אפשר להריץ שוב בלי כפילויות
async function copyIntoBuilding(targetId, sourceFloors, floorIds, sourceItems) {
  const [existing, existingItems] = await Promise.all([
    q(sb.from('floors').select('*').eq('building_id', targetId).order('level')),
    q(sb.from('assets').select('id,name,asset_type_id').eq('building_id', targetId)),
  ]);

  // סדר הקומות ביעד מלמטה למעלה. כל קומה חסרה נכנסת מעל הקומה שמתחתיה במקור
  const order = [...existing];
  const target = new Map(); // קומה במקור -> קומה ביעד
  let below = null;
  for (const f of [...sourceFloors].sort((a, b) => a.level - b.level)) {
    let t = matchFloor(existing, f);
    if (!t && floorIds.has(f.id)) {
      t = { isNew: true, building_id: targetId, number: f.number, name: f.name, notes: f.notes };
      const lower = hasNumber(f) ? order.findLastIndex(x => hasNumber(x) && x.number < f.number) : -1;
      order.splice(Math.max(order.indexOf(below), lower) + 1, 0, t);
    }
    if (t) { target.set(f.id, t); below = t; }
  }

  const moved = order.map((f, level) => ({ f, level })).filter(x => !x.f.isNew && x.f.level !== x.level);
  await Promise.all(moved.map(x => q(sb.from('floors').update({ level: x.level }).eq('id', x.f.id))));
  const rows = order.flatMap(({ isNew, ...f }, level) => isNew ? [{ ...f, level }] : []);
  if (rows.length) {
    const made = await q(sb.from('floors').insert(rows).select());
    order.forEach((f, level) => { if (f.isNew) f.id = made.find(m => m.level === level).id; });
  }

  // פריט עם אותו סוג ואותו שם כבר קיים בבניין? מדלגים
  const itemRows = sourceItems
    .filter(i => !existingItems.some(x => x.asset_type_id === i.asset_type_id && x.name === i.name))
    .map(i => ({ building_id: targetId, floor_id: target.get(i.floor_id)?.id ?? null, asset_type_id: i.asset_type_id, name: i.name, status: 'active' }));
  if (itemRows.length) await q(sb.from('assets').insert(itemRows));
  return { floors: rows.length, items: itemRows.length };
}
