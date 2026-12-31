// =====================================================================
// vendors.js - בלוק חברות ואנשי קשר: רשימה אחת לכל האפליקציה
// =====================================================================

async function screenVendors() {
  setPage({ title: 'חברות ואנשי קשר', back: '#/' });
  const [vendors, contacts, links] = await Promise.all([
    q(sb.from('vendors').select('*')),
    q(sb.from('contacts').select('*')),
    q(sb.from('asset_vendors').select('vendor_id,asset_id')),
  ]);
  vendors.sort(byHebrew);
  contacts.sort(byHebrew);
  const usedBy = vid => new Set(links.filter(l => l.vendor_id === vid).map(l => l.asset_id)).size;

  app().innerHTML = `
    <div class="toolbar"><div class="grow"></div><button class="btn primary" data-act="addVendor">+ חברה</button></div>
    ${vendors.map(v => `<div class="card">
      <div class="card-row">
        <div class="grow">
          <div class="title">${esc(v.name)}</div>
          ${v.specialty ? `<div class="sub">${esc(v.specialty)}</div>` : ''}
          ${v.phone ? `<div>${phoneLink(v.phone)}</div>` : ''}
          ${v.email ? `<div><a href="mailto:${esc(v.email)}">${esc(v.email)}</a></div>` : ''}
          ${v.notes ? `<div class="sub">${esc(v.notes)}</div>` : ''}
          ${usedBy(v.id) ? `<div class="muted small">${usedBy(v.id) === 1 ? 'מקושרת לפריט אחד' : `מקושרת ל-${usedBy(v.id)} פריטים`}</div>` : ''}
        </div>
        <button class="btn small" data-act="editVendor" data-id="${v.id}" aria-label="עריכת ${esc(v.name)}">✎</button>
      </div>
      ${contacts.filter(c => c.vendor_id === v.id).map(c => `
        <div class="event-line">
          <div class="grow"><b>${esc(c.name)}</b>${c.role ? ` <span class="muted small">${esc(c.role)}</span>` : ''}
            ${c.phone ? `<div>${phoneLink(c.phone)}</div>` : ''}
            ${c.email ? `<div><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>` : ''}</div>
          <button class="btn small" data-act="editContact" data-id="${c.id}" aria-label="עריכת ${esc(c.name)}">✎</button>
        </div>`).join('')}
      <div class="actions"><button class="btn small" data-act="addContact" data-id="${v.id}">+ איש קשר</button></div>
    </div>`).join('') || emptyBox('📇', 'עדיין אין חברות.<br>אפשר להוסיף כאן, או מתוך תעודת הזהות של פריט.')}`;

  bindActions({
    addVendor: () => openVendorForm(vendors),
    editVendor: id => openVendorForm(vendors, vendors.find(v => v.id === id), usedBy(id)),
    addContact: vendorId => openContactForm(vendorId),
    editContact: id => { const c = contacts.find(x => x.id === id); openContactForm(c.vendor_id, c); },
  });
}

function checkVendorName(vendors, name, id) {
  if (vendors.some(v => v.id !== id && normHe(v.name) === normHe(name))) {
    toast('כבר יש חברה בשם הזה', 'error');
    throw new Error('duplicate');
  }
}

function openVendorForm(vendors, vendor, used = 0) {
  openForm({
    title: vendor ? 'עריכת חברה' : 'חברה חדשה',
    fields: [
      { name: 'name', label: 'שם החברה', required: true, value: vendor?.name },
      { name: 'specialty', label: 'תחום', value: vendor?.specialty, placeholder: 'לדוגמה: מעליות' },
      { name: 'phone', label: 'טלפון', type: 'tel', value: vendor?.phone },
      { name: 'email', label: 'מייל', type: 'email', value: vendor?.email },
      { name: 'notes', label: 'הערות', type: 'textarea', value: vendor?.notes },
    ],
    onSubmit: async v => {
      checkVendorName(vendors, v.name, vendor?.id);
      const row = { name: v.name, specialty: v.specialty || null, phone: v.phone || null, email: v.email || null, notes: v.notes || null };
      if (vendor) await q(sb.from('vendors').update(row).eq('id', vendor.id));
      else await q(sb.from('vendors').insert(row));
      toast('נשמר ✔');
      route();
    },
  });
  if (vendor) addDeleteButton(async () => {
    if (!await confirmBox('מחיקת חברה', `למחוק את "${vendor.name}" ואת אנשי הקשר שלה?${used ? ` היא תוסר גם מ-${used} פריטים.` : ''} אי אפשר לבטל.`)) return;
    await q(sb.from('vendors').delete().eq('id', vendor.id));
    toast('החברה נמחקה');
    route();
  });
}

function openContactForm(vendorId, contact) {
  openForm({
    title: contact ? 'עריכת איש קשר' : 'איש קשר חדש',
    fields: [
      { name: 'name', label: 'שם', required: true, value: contact?.name },
      { name: 'role', label: 'תפקיד', value: contact?.role, placeholder: 'לדוגמה: טכנאי, מוקד' },
      { name: 'phone', label: 'טלפון', type: 'tel', value: contact?.phone },
      { name: 'email', label: 'מייל', type: 'email', value: contact?.email },
    ],
    onSubmit: async v => {
      const row = { name: v.name, role: v.role || null, phone: v.phone || null, email: v.email || null };
      if (contact) await q(sb.from('contacts').update(row).eq('id', contact.id));
      else await q(sb.from('contacts').insert({ ...row, vendor_id: vendorId }));
      toast('נשמר ✔');
      route();
    },
  });
  if (contact) addDeleteButton(async () => {
    if (!await confirmBox('מחיקת איש קשר', `למחוק את "${contact.name}"? אי אפשר לבטל.`)) return;
    await q(sb.from('contacts').delete().eq('id', contact.id));
    toast('איש הקשר נמחק');
    route();
  });
}

// ---------- קישור חברה לפריט. אפשר ליצור חברה ואיש קשר חדשים באותו חלון ----------
function openLinkForm(item, vendors, contacts, link) {
  const NEW = 'new';
  const startVendor = link?.vendor_id ?? vendors[0]?.id ?? NEW;
  const contactOptions = vid => [['', 'בלי איש קשר'],
    ...contacts.filter(c => c.vendor_id === vid).map(c => [c.id, c.name]), [NEW, '+ איש קשר חדש']];

  openForm({
    title: `חברה: ${item.name}`,
    fields: [
      { name: 'vendor', label: 'חברה', type: 'select', value: startVendor, options: [...vendors.map(v => [v.id, v.name]), [NEW, '+ חברה חדשה']] },
      { name: 'vendorName', label: 'שם החברה החדשה' },
      { name: 'vendorPhone', label: 'טלפון החברה', type: 'tel' },
      { name: 'role', label: 'תפקיד בפריט הזה', value: link?.role, placeholder: 'לדוגמה: חברת שירות, בודק מוסמך' },
      { name: 'contact', label: 'איש קשר', type: 'select', value: link?.contact_id ?? '', options: contactOptions(startVendor) },
      { name: 'contactName', label: 'שם איש הקשר' },
      { name: 'contactPhone', label: 'טלפון איש הקשר', type: 'tel' },
    ],
    onSubmit: async v => {
      // קודם בודקים הכול, ורק אחר כך שומרים
      if (v.vendor === NEW) {
        if (!v.vendorName) { toast('נא למלא את שם החברה', 'error'); throw new Error('vendor'); }
        checkVendorName(vendors, v.vendorName);
      }
      if (v.contact === NEW && !v.contactName) { toast('נא למלא את שם איש הקשר', 'error'); throw new Error('contact'); }

      let vendorId = v.vendor, contactId = v.contact || null;
      if (vendorId === NEW) {
        const made = await q(sb.from('vendors').insert({ name: v.vendorName, phone: v.vendorPhone || null }).select().single());
        vendorId = made.id;
        // אם השמירה תיעצר בהמשך, לחיצה נוספת תשתמש בחברה שכבר נוצרה
        vendors.push(made);
        el.vendor.insertAdjacentHTML('afterbegin', `<option value="${made.id}">${esc(made.name)}</option>`);
        el.vendor.value = made.id;
        show();
      }
      if (contactId === NEW) {
        const made = await q(sb.from('contacts').insert({ vendor_id: vendorId, name: v.contactName, phone: v.contactPhone || null }).select().single());
        contactId = made.id;
        contacts.push(made);
        el.contact.insertAdjacentHTML('afterbegin', `<option value="${made.id}">${esc(made.name)}</option>`);
        el.contact.value = made.id;
        show();
      }
      const row = { vendor_id: vendorId, contact_id: contactId, role: v.role || null };
      if (link) await q(sb.from('asset_vendors').update(row).eq('id', link.id));
      else await q(sb.from('asset_vendors').insert({ ...row, asset_id: item.id }));
      toast('נשמר ✔');
      route();
    },
  });

  const form = $('#modalRoot form');
  const el = form.elements;
  const toggle = (name, on) => { el[name].hidden = !on; $(`label[for=f_${name}]`, form).hidden = !on; };
  const show = () => {
    toggle('vendorName', el.vendor.value === NEW);
    toggle('vendorPhone', el.vendor.value === NEW);
    toggle('contactName', el.contact.value === NEW);
    toggle('contactPhone', el.contact.value === NEW);
  };
  el.vendor.onchange = () => {
    el.contact.innerHTML = contactOptions(el.vendor.value).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
    show();
  };
  el.contact.onchange = show;
  show();
  $('.actions', form).insertAdjacentHTML('beforebegin', '<p class="muted small">טלפונים ופרטים של חברה קיימת משנים במסך "חברות ואנשי קשר".</p>');

  if (link) addDeleteButton(async () => {
    if (!await confirmBox('הסרת חברה', 'להסיר את החברה מהפריט הזה? היא תישאר ברשימת החברות.', 'הסרה')) return;
    await q(sb.from('asset_vendors').delete().eq('id', link.id));
    toast('החברה הוסרה מהפריט');
    route();
  }, 'הסרה מהפריט');
}
