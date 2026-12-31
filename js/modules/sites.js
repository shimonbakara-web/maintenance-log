// =====================================================================
// sites.js - בלוק מתחמים: מסך ראשי (מתחמים ובניינים) + הקמת מתחם חדש
// =====================================================================

// סוגי בניין - משמשים גם את building.js
const KIND_ICON = { building: '🏢', common: '🌳' };
const KIND_OPTIONS = [['building', 'בניין'], ['common', 'שטח משותף']];

// =====================================================================
// מסך ראשי: מתחמים ובניינים
// =====================================================================
async function screenHome() {
  setPage({ title: 'יומן אחזקה' });
  const [sites, buildings, floors] = await Promise.all([
    q(sb.from('sites').select('*').order('created_at')),
    q(sb.from('buildings').select('*').order('created_at')),
    q(sb.from('floors').select('building_id')),
  ]);
  if (!sites.length) return screenNewSite();

  const floorCount = id => floors.filter(f => f.building_id === id).length;

  app().innerHTML = `
    <a class="card" href="#/infra">
      <div class="card-row">
        <div class="home-icon">${iconHtml('tools')}</div>
        <div class="grow">
          <div class="title">תשתיות</div>
          <div class="sub">כל הסוגים והלוגואים</div>
        </div>
        <div class="muted">‹</div>
      </div>
    </a>
    <a class="card" href="#/vendors">
      <div class="card-row">
        <div class="home-icon">${iconHtml('phone-call')}</div>
        <div class="grow">
          <div class="title">חברות ואנשי קשר</div>
          <div class="sub">טלפונים של ספקים, טכנאים ובודקים</div>
        </div>
        <div class="muted">‹</div>
      </div>
    </a>
    <a class="card" href="#/documents">
      <div class="card-row">
        <div class="home-icon">${iconHtml('file-text')}</div>
        <div class="grow">
          <div class="title">מסמכים</div>
          <div class="sub">חשבוניות, הצעות מחיר ותסקירים</div>
        </div>
        <div class="muted">‹</div>
      </div>
    </a>` + sites.map(site => `
    <div class="section-title">
      <h2>📍 ${esc(site.name)}</h2>
      <div>
        <button class="btn small" data-act="editSite" data-id="${site.id}" title="עריכת מתחם">✎</button>
        <button class="btn small danger" data-act="delSite" data-id="${site.id}" title="מחיקת מתחם">🗑</button>
      </div>
    </div>
    ${site.address ? `<div class="muted small" style="margin:-6px 0 10px">${esc(site.address)}</div>` : ''}
    ${buildings.filter(b => b.site_id === site.id).map(b => {
      const n = floorCount(b.id);
      return `<a class="card" href="#/building/${b.id}">
        <div class="card-row">
          <div style="font-size:1.6rem">${KIND_ICON[b.kind] ?? '🏢'}</div>
          <div class="grow">
            <div class="title">${esc(b.name)}</div>
            <div class="sub">${n ? `${n} קומות` : 'עדיין לא הוגדרו קומות'}</div>
          </div>
          <div class="muted">‹</div>
        </div>
      </a>`;
    }).join('') || '<div class="muted" style="margin-bottom:10px">אין עדיין בניינים במתחם הזה</div>'}
    <button class="btn small" data-act="addBuilding" data-id="${site.id}">+ בניין</button>
  `).join('<div style="height:14px"></div>') + `
    <div class="actions" style="margin-top:28px">
      <button class="btn small" data-act="addSite">+ מתחם נוסף</button>
    </div>`;

  bindActions({
    addBuilding: siteId => openForm({
      title: 'בניין חדש',
      fields: [
        { name: 'name', label: 'שם', required: true, placeholder: 'לדוגמה: בניין 3' },
        { name: 'kind', label: 'סוג', type: 'select', options: KIND_OPTIONS },
      ],
      onSubmit: async v => {
        await q(sb.from('buildings').insert({ site_id: siteId, name: v.name, kind: v.kind }));
        route();
      },
    }),
    editSite: id => {
      const s = sites.find(x => x.id === id);
      openForm({
        title: 'עריכת מתחם',
        fields: [
          { name: 'name', label: 'שם', required: true, value: s.name },
          { name: 'address', label: 'כתובת', value: s.address },
        ],
        onSubmit: async v => {
          await q(sb.from('sites').update({ name: v.name, address: v.address || null }).eq('id', id));
          route();
        },
      });
    },
    delSite: async id => {
      const s = sites.find(x => x.id === id);
      const n = buildings.filter(b => b.site_id === id).length;
      if (!await confirmBox('מחיקת מתחם', `למחוק את "${s.name}"? יימחקו גם ${n} הבניינים שבו, וכל הקומות והתשתיות שלהם. אי אפשר לבטל.`)) return;
      await q(sb.from('sites').delete().eq('id', id));
      toast('המתחם נמחק');
      route();
    },
    addSite: () => screenNewSite(),
  });
}

// =====================================================================
// הקמת מתחם חדש
// =====================================================================
function screenNewSite() {
  setPage({ title: 'מתחם חדש', back: '#/' });
  app().innerHTML = `
    <div class="card">
      <form id="siteForm">
        <label>שם המתחם *</label>
        <input name="name" required placeholder="לדוגמה: מתחם הרצל" />
        <label>כתובת</label>
        <input name="address" />
        <div class="row2">
          <div><label>כמה בניינים להוסיף עכשיו?</label><input name="count" type="number" value="0" min="0" max="50" inputmode="numeric" /></div>
          <div><label>שם בסיס לבניין</label><input name="prefix" value="בניין" /></div>
        </div>
        <div class="muted small">אפשר גם להשאיר 0 ולהוסיף בניינים אחד-אחד אחר כך.</div>
        <div class="actions"><button class="btn primary block">יצירה</button></div>
      </form>
    </div>`;
  bindActions({});
  $('#siteForm').onsubmit = async e => {
    e.preventDefault();
    const f = e.target.elements;
    if (!f.name.value.trim()) return toast('נא למלא שם מתחם', 'error');
    e.target.querySelector('button').disabled = true;
    const site = await q(sb.from('sites').insert({ name: f.name.value.trim(), address: f.address.value.trim() || null }).select().single());
    const n = Math.max(0, Math.min(50, Number(f.count.value) || 0));
    const prefix = f.prefix.value.trim() || 'בניין';
    if (n) await q(sb.from('buildings').insert([...Array(n)].map((_, i) => ({ site_id: site.id, name: `${prefix} ${i + 1}` }))));
    toast('המתחם נוצר ✔');
    location.hash = '#/';
    route();
  };
}
