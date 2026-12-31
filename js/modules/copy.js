// =====================================================================
// copy.js - שכפול תעודת זהות מפריט אחד לפריטים אחרים מאותו סוג
// =====================================================================

// שדות שבדרך כלל שונים בין פריט לפריט, ולכן לא מסומנים מראש
const UNIQUE_WORDS = ['כינוי', 'משרד העבודה', 'סידורי', 'רישוי', 'מפתח', 'תפקיד', 'מזין', 'משרת', 'רואים', 'איפה', 'שימוש'];
const looksUnique = label => UNIQUE_WORDS.some(w => normHe(label).includes(normHe(w)));

// source: { fixed: [{field, value}], dated: [{field, event}], links: [{link, label}] }
async function openCopyForm(item, type, data, source) {
  const others = data.items.filter(i => i.asset_type_id === type.id && i.id !== item.id);
  if (!others.length) { toast(`אין עוד פריטים מסוג "${type.name}". קודם מוסיפים אותם, ואז משכפלים.`, 'error'); return; }
  if (!source.fixed.length && !source.dated.length && !source.links.length) {
    toast('אין עדיין מה לשכפל. קודם ממלאים פרטים בפריט הזה.', 'error'); return;
  }

  const sites = await q(sb.from('sites').select('*').order('created_at'));
  const siteOf = it => data.buildings.find(b => b.id === it.building_id)?.site_id;
  const countIn = siteId => others.filter(i => siteOf(i) === siteId).length;
  const chosen = new Set(); // נשמר גם כשמחליפים מתחם

  const check = (name, value, text, on) => `
    <label class="check"><input type="checkbox" data-${name}="${value}" ${on ? 'checked' : ''}/> <span>${text}</span></label>`;

  openForm({
    title: `שכפול מ"${item.name}"`,
    fields: [],
    submitLabel: 'שכפול',
    onSubmit: async () => {
      const picked = name => new Set($$(`[data-${name}]:checked`, form).map(el => el.dataset[name]));
      const fixed = source.fixed.filter(x => picked('fixed').has(x.field.id));
      const dated = source.dated.filter(x => picked('dated').has(x.field.id));
      const links = source.links.filter(x => picked('link').has(x.link.id));
      if (!chosen.size) { toast('לא סימנת לאן לשכפל', 'error'); throw new Error('targets'); }
      if (!fixed.length && !dated.length && !links.length) { toast('לא סימנת מה לשכפל', 'error'); throw new Error('content'); }
      const skipped = await copyCard([...chosen], { fixed, dated, links }, $('#copyOverwrite', form).checked);
      toast(`השכפול הושלם ✔${skipped ? ` פרטים שכבר היו מלאים ולא הוחלפו: ${skipped}.` : ''}`);
      route();
    },
  });

  const form = $('#modalRoot form');
  const home = siteOf(item);
  $('.actions', form).insertAdjacentHTML('beforebegin', `
    <label for="copySite">מתחם</label>
    <select id="copySite">${sites.map(s => `
      <option value="${s.id}" ${s.id === home ? 'selected' : ''}>${esc(s.name)} (${countIn(s.id)})</option>`).join('')}</select>
    <div class="section-title"><h3>לאן לשכפל?</h3><button type="button" class="btn small" id="copyAll">סימון הכול</button></div>
    <div id="copyTargets"></div>
    <h3 class="copy-head">מה לשכפל?</h3>
    <div class="muted small">מה שבדרך כלל ייחודי לכל פריט לא מסומן מראש.</div>
    ${source.fixed.map(({ field, value }) => check('fixed', field.id,
      `${esc(field.label)}: <b>${esc(field.kind === 'date' ? fmtDate(value) : value)}</b>`, !looksUnique(field.label))).join('')}
    ${source.links.map(({ link, label }) => check('link', link.id, `חברה: <b>${esc(label)}</b>`, true)).join('')}
    ${source.dated.map(({ field, event }) => check('dated', field.id,
      `${esc(field.label)}, הרישום האחרון: <b>${fmtDate(event.event_date)}</b>`, false)).join('')}
    ${source.fixed.length ? `<div class="copy-over">
      <label class="check"><input type="checkbox" id="copyOverwrite"/> <span>להחליף גם פרטים שכבר מלאים בפריטים שסימנת</span></label>
    </div>` : '<input type="checkbox" id="copyOverwrite" hidden/>'}`);

  const submit = $('button[type=submit]', form);
  const visible = () => others.filter(i => siteOf(i) === $('#copySite').value);
  const update = () => {
    submit.textContent = chosen.size === 0 ? 'שכפול' : chosen.size === 1 ? 'שכפול לפריט אחד' : `שכפול ל-${chosen.size} פריטים`;
    const list = visible();
    const all = list.length > 0 && list.every(i => chosen.has(i.id));
    $('#copyAll').textContent = all ? 'ביטול הסימון' : 'סימון הכול';
    $('#copyAll').hidden = !list.length;
  };
  const renderTargets = () => {
    const list = visible();
    $('#copyTargets').innerHTML = data.buildings.map(b => {
      const inBuilding = list.filter(i => i.building_id === b.id);
      return inBuilding.length ? `<div class="copy-building">${esc(b.name)}</div>${inBuilding.map(i => {
        const floor = data.floors.find(f => f.id === i.floor_id);
        return check('target', i.id, `${esc(i.name)} <span class="muted small">${esc(floor ? floorFull(floor) : GENERAL_LABEL)}</span>`, chosen.has(i.id));
      }).join('')}` : '';
    }).join('') || `<div class="muted small">אין במתחם הזה עוד פריטים מסוג "${esc(type.name)}"</div>`;
    update();
  };

  $('#copySite').onchange = renderTargets;
  $('#copyTargets').onchange = e => {
    const id = e.target.dataset.target;
    if (e.target.checked) chosen.add(id); else chosen.delete(id);
    update();
  };
  $('#copyAll').onclick = () => {
    const list = visible();
    const all = list.every(i => chosen.has(i.id));
    list.forEach(i => all ? chosen.delete(i.id) : chosen.add(i.id));
    renderTargets();
  };
  renderTargets();
}

// ההעתקה עצמה. מה שכבר קיים לא נרשם פעמיים, כך שאפשר לשכפל שוב בלי כפילויות.
// מחזירה כמה פרטים דולגו כי כבר היה בהם ערך אחר
async function copyCard(ids, { fixed, dated, links }, overwrite) {
  const [values, events, vendors] = await Promise.all([
    q(sb.from('asset_values').select('*').in('asset_id', ids)),
    q(sb.from('asset_events').select('*').in('asset_id', ids)),
    q(sb.from('asset_vendors').select('*').in('asset_id', ids)),
  ]);
  let skipped = 0;
  const valueRows = [], eventRows = [], linkRows = [];
  for (const asset_id of ids) {
    for (const { field, value } of fixed) {
      const old = values.find(v => v.asset_id === asset_id && v.field_id === field.id)?.value;
      if (old === value) continue;
      if (old && !overwrite) { skipped++; continue; }
      valueRows.push({ asset_id, field_id: field.id, value });
    }
    for (const { field, event } of dated) {
      const { event_date, valid_until, note } = event;
      const exists = events.some(e => e.asset_id === asset_id && e.field_id === field.id
        && e.event_date === event_date && e.valid_until === valid_until && e.note === note);
      if (!exists) eventRows.push({ asset_id, field_id: field.id, event_date, valid_until, note });
    }
    for (const { link: { vendor_id, contact_id, role } } of links) {
      const exists = vendors.some(l => l.asset_id === asset_id && l.vendor_id === vendor_id && l.role === role);
      if (!exists) linkRows.push({ asset_id, vendor_id, contact_id, role });
    }
  }
  if (valueRows.length) await q(sb.from('asset_values').upsert(valueRows, { onConflict: 'asset_id,field_id' }));
  if (eventRows.length) await q(sb.from('asset_events').insert(eventRows));
  if (linkRows.length) await q(sb.from('asset_vendors').insert(linkRows));
  return skipped;
}
