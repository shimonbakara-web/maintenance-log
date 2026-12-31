// =====================================================================
// building.js - בלוק בניין: פרטי הבניין + הגדרת הקומות שלו
// =====================================================================

// מה שמוצג לקומה: השם אם יש, אחרת "קומה 3"
const floorLabel = f => f.name || `קומה ${f.number}`;
const hasNumber = f => f.number !== null && f.number !== undefined;

function parseFloorNumber(v) {
  const n = Number(v);
  if (v === '' || !Number.isInteger(n)) { toast('מספר קומה חייב להיות מספר שלם (אפשר גם שלילי)', 'error'); throw new Error('number'); }
  return n;
}

// בטופס קומה בודדת: מספר רשות, שם רשות, אבל לפחות אחד מהם
function parseFloorFields(v) {
  if (v.number === '' && !v.name) { toast('צריך למלא מספר או שם (או את שניהם)', 'error'); throw new Error('empty'); }
  return { number: v.number === '' ? null : parseFloorNumber(v.number), name: v.name || null };
}

async function screenBuilding(id) {
  const [b, floorsAll, buildings, itemsAll, types] = await Promise.all([
    q(sb.from('buildings').select('*').eq('id', id).single()),
    q(sb.from('floors').select('*').order('level')),
    q(sb.from('buildings').select('id,name,site_id').order('created_at')),
    q(sb.from('assets').select('id,name,asset_type_id,building_id,floor_id,status')),
    q(sb.from('asset_types').select('*')),
  ]);
  setPage({ title: b.name, back: '#/' });

  // סדר מלמטה למעלה (bottomUp), ובתצוגה הופכים - הקומה העליונה למעלה, כמו בבניין אמיתי
  const bottomUp = floorsAll.filter(f => f.building_id === id);
  const topDown = [...bottomUp].reverse();
  const items = itemsAll.filter(i => i.building_id === id);
  const general = items.filter(i => !i.floor_id);
  const onFloor = fid => items.filter(i => i.floor_id === fid);
  const others = buildings.filter(x => x.id !== id);
  const countIn = bid => floorsAll.filter(f => f.building_id === bid).length;
  const maxLevel = bottomUp.length ? bottomUp[bottomUp.length - 1].level : -1;
  const minLevel = bottomUp.length ? bottomUp[0].level : 1;
  const numbers = bottomUp.filter(hasNumber).map(f => f.number);
  const maxNumber = numbers.length ? Math.max(...numbers) : -1;

  app().innerHTML = `
    <div class="toolbar">
      <span class="badge">${KIND_ICON[b.kind] ?? '🏢'} ${esc(KIND_OPTIONS.find(k => k[0] === b.kind)?.[1] ?? '')}</span>
      <div class="grow"></div>
      <button class="btn small" data-act="editBuilding">✎ עריכה</button>
      <button class="btn small danger" data-act="delBuilding">🗑 מחיקה</button>
    </div>

    <a class="card" href="#/general/${id}">
      <div class="card-row">
        <div class="home-icon">${iconHtml('building-skyscraper')}</div>
        <div class="grow">
          <div class="title">${GENERAL_LABEL}</div>
          ${general.length ? iconChips(types, general) : '<div class="sub">תשתיות שלא שייכות לקומה אחת</div>'}
        </div>
        <div class="muted">‹</div>
      </div>
    </a>

    <div class="section-title">
      <h2>קומות ${bottomUp.length ? `<span class="muted small">(${bottomUp.length})</span>` : ''}</h2>
      ${bottomUp.length && others.length ? '<button class="btn small" data-act="copyFloors">⧉ העתקה לבניינים אחרים</button>' : ''}
    </div>

    ${topDown.length > 1 ? '<div class="muted small" style="margin:-4px 0 8px">לשינוי הסדר: תפוס את ⠿ וגרור למעלה או למטה</div>' : ''}
    ${topDown.length ? `<div class="floors" id="floorList">${topDown.map(f => `
      <div class="card floor-row" data-floor="${f.id}">
        <div class="card-row">
          <div class="drag-handle" title="גרירה לשינוי הסדר" aria-label="גרירה">⠿</div>
          ${hasNumber(f) ? `<div class="floor-num" title="מספר קומה">${f.number}</div>`
            : '<div class="floor-num empty" title="בלי מספר">–</div>'}
          <a class="grow floor-link" href="#/floor/${f.id}">
            <div class="title">${esc(floorLabel(f))} <span class="muted">‹</span></div>
            ${f.notes ? `<div class="sub">${esc(f.notes)}</div>` : ''}
            ${onFloor(f.id).length ? iconChips(types, onFloor(f.id)) : ''}
          </a>
          <div class="floor-actions">
            <button class="btn small" data-act="editFloor" data-id="${f.id}" title="עריכה">✎</button>
            <button class="btn small danger" data-act="delFloor" data-id="${f.id}" title="מחיקה">🗑</button>
          </div>
        </div>
      </div>`).join('')}</div>`
    : emptyBox('🏗️', 'עדיין אין קומות בבניין הזה.<br>אפשר להוסיף קומה אחת, או כמה קומות בבת אחת.')}

    <div class="actions">
      <button class="btn primary" data-act="addFloor">+ קומה</button>
      <button class="btn" data-act="addRange">+ כמה קומות בבת אחת</button>
    </div>`;

  // גרירה לשינוי סדר (SortableJS). משנה רק את סדר התצוגה (level), לא את מספרי הקומות.
  const list = $('#floorList');
  if (list && bottomUp.length > 1) {
    Sortable.create(list, {
      handle: '.drag-handle',
      animation: 150,
      ghostClass: 'drag-ghost',
      chosenClass: 'drag-chosen',
      onEnd: async e => {
        if (e.oldIndex === e.newIndex) return;
        // ברשימה העליונה למעלה, לכן level = מספר השורות פחות המיקום
        const ids = $$('[data-floor]', list).map(el => el.dataset.floor);
        const changes = ids.map((fid, i) => ({ f: bottomUp.find(x => x.id === fid), level: ids.length - 1 - i }))
          .filter(c => c.f.level !== c.level);
        try {
          await Promise.all(changes.map(c => q(sb.from('floors').update({ level: c.level }).eq('id', c.f.id))));
          toast('הסדר נשמר ✔');
        } catch { /* ההודעה כבר הוצגה; הטעינה מחדש תחזיר את הסדר האמיתי */ }
        route(); // טוען מחדש כדי שכל הכפתורים יעבדו לפי הסדר החדש (הגלילה נשמרת)
      },
    });
  }

  bindActions({

    addFloor: () => openForm({
      title: 'קומה חדשה',
      fields: [
        { name: 'number', label: 'מספר קומה', type: 'number', value: maxNumber + 1,
          hint: 'מספר שלילי = תת-קרקע (למשל -1). אפשר למחוק ולהשאיר רק שם.' },
        { name: 'name', label: 'שם', placeholder: 'לדוגמה: גג, לובי, חניון' },
        ...(bottomUp.length ? [{ name: 'pos', label: 'איפה למקם?', type: 'select',
          options: [['top', 'מעל הקומה העליונה'], ['bottom', 'מתחת לקומה התחתונה']] }] : []),
        { name: 'notes', label: 'הערות', type: 'textarea' },
      ],
      onSubmit: async v => {
        const level = !bottomUp.length ? 0 : v.pos === 'bottom' ? minLevel - 1 : maxLevel + 1;
        await q(sb.from('floors').insert({ building_id: id, ...parseFloorFields(v), level, notes: v.notes || null }));
        toast('הקומה נוספה ✔');
        route();
      },
    }),

    addRange: () => openForm({
      title: 'הוספת כמה קומות',
      intro: bottomUp.length ? 'הקומות החדשות יתווספו מעל הקומה העליונה הקיימת.' : '',
      fields: [
        { name: 'from', label: 'מקומה', type: 'number', value: bottomUp.length ? maxNumber + 1 : '0', required: true, hint: 'מספר שלילי = תת-קרקע (למשל -2)' },
        { name: 'to', label: 'עד קומה', type: 'number', value: bottomUp.length ? '' : '4', required: true },
        { name: 'ground', label: 'שם לקומה 0 (אם היא בטווח)', value: 'קומת קרקע' },
        { name: 'roof', label: 'להוסיף גם "גג" מעל הקומה האחרונה', type: 'checkbox', value: !bottomUp.length },
      ],
      submitLabel: 'הוספה',
      onSubmit: async v => {
        const from = parseFloorNumber(v.from), to = parseFloorNumber(v.to);
        if (from > to) { toast('"מקומה" צריך להיות קטן או שווה ל"עד קומה"', 'error'); throw new Error('range'); }
        if (to - from > 100) { toast('יותר מדי קומות בבת אחת', 'error'); throw new Error('range'); }
        const rows = [];
        for (let n = from; n <= to; n++) rows.push({ number: n, name: n === 0 ? (v.ground || null) : null });
        if (v.roof) rows.push({ number: to + 1, name: 'גג' });
        const start = maxLevel + 1;
        await q(sb.from('floors').insert(rows.map((r, i) => ({ building_id: id, ...r, level: start + i }))));
        toast(`נוספו ${rows.length} קומות ✔ אפשר לתת שם לכל קומה בלחיצה על ✎`);
        route();
      },
    }),

    editFloor: fid => {
      const f = bottomUp.find(x => x.id === fid);
      openForm({
        title: 'עריכת קומה',
        fields: [
          { name: 'number', label: 'מספר קומה', type: 'number', value: f.number, hint: 'אפשר להשאיר ריק אם יש שם' },
          { name: 'name', label: 'שם', value: f.name, placeholder: 'אפשר להשאיר ריק אם יש מספר' },
          { name: 'notes', label: 'הערות', type: 'textarea', value: f.notes },
        ],
        onSubmit: async v => {
          await q(sb.from('floors').update({ ...parseFloorFields(v), notes: v.notes || null }).eq('id', fid));
          route();
        },
      });
    },

    delFloor: async fid => {
      const f = bottomUp.find(x => x.id === fid);
      if (!await confirmBox('מחיקת קומה', `למחוק את "${floorLabel(f)}"?${onFloor(fid).length ? ` הפריטים שבה (${onFloor(fid).length}) יעברו ל"${GENERAL_LABEL}".` : ''}`)) return;
      await q(sb.from('floors').delete().eq('id', fid));
      toast('הקומה נמחקה');
      route();
    },

    editBuilding: () => openForm({
      title: 'עריכת בניין',
      fields: [
        { name: 'name', label: 'שם', required: true, value: b.name },
        { name: 'kind', label: 'סוג', type: 'select', value: b.kind, options: KIND_OPTIONS },
      ],
      onSubmit: async v => {
        await q(sb.from('buildings').update({ name: v.name, kind: v.kind }).eq('id', id));
        route();
      },
    }),

    delBuilding: async () => {
      if (!await confirmBox('מחיקת בניין', `למחוק את "${b.name}"${bottomUp.length ? ` ואת ${bottomUp.length} הקומות שלו` : ''}?${items.length ? ` יימחקו גם ${items.length} הפריטים שבו.` : ''} אי אפשר לבטל.`)) return;
      await q(sb.from('buildings').delete().eq('id', id));
      toast('הבניין נמחק');
      location.hash = '#/';
    },

    copyFloors: () => openForm({
      title: 'העתקת קומות',
      intro: `${bottomUp.length} הקומות של "${esc(b.name)}" יועתקו לבניינים שתסמן. <b>אם בבניין כבר יש קומות, הן יוחלפו, והפריטים שבהן יעברו ל"${GENERAL_LABEL}".</b> התשתיות עצמן לא מועתקות.`,
      fields: others.map(o => ({
        name: 'b_' + o.id, type: 'checkbox',
        label: o.name + (countIn(o.id) ? ` (יש בו ${countIn(o.id)} קומות, יוחלפו)` : ''),
      })),
      submitLabel: 'העתקה',
      onSubmit: async v => {
        const targets = others.filter(o => v['b_' + o.id]);
        if (!targets.length) { toast('לא סימנת אף בניין', 'error'); throw new Error('none'); }
        for (const t of targets) {
          await q(sb.from('floors').delete().eq('building_id', t.id));
          await q(sb.from('floors').insert(bottomUp.map(f => ({ building_id: t.id, number: f.number, name: f.name, level: f.level, notes: f.notes }))));
        }
        toast(`הקומות הועתקו ל-${targets.length} בניינים ✔`);
      },
    }),
  });
}
