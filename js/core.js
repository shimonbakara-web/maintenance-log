// =====================================================================
// core.js - הבסיס: חיבור ל-Supabase, חלונות טופס, הודעות, עזרים
// =====================================================================

const sb = window.supabase.createClient(APP_CONFIG.SUPABASE_URL, APP_CONFIG.SUPABASE_KEY);
let currentUser = null;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const app = () => $('#app');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  $('#toastRoot').appendChild(el);
  setTimeout(() => el.remove(), type === 'error' ? 5000 : 2500);
}

// מריץ שאילתת Supabase ומחזיר data, או מציג שגיאה וזורק
async function q(promise) {
  const { data, error } = await promise;
  if (error) {
    console.error(error);
    toast('שגיאה: ' + error.message, 'error');
    throw error;
  }
  return data;
}

// מחבר כפתורים עם data-act="שם" לפונקציות של המסך הנוכחי
function bindActions(handlers) {
  app().onclick = e => {
    const el = e.target.closest('[data-act]');
    if (!el || !app().contains(el)) return;
    const fn = handlers[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el.dataset.id, el); }
  };
}

const emptyBox = (icon, html) => `<div class="empty"><div class="big">${icon}</div>${html}</div>`;

// ---------- חלון טופס גנרי ----------
// fields: [{ name, label, type: text|number|textarea|select|checkbox, options:[[value,label]], required, value, placeholder, hint }]
function openForm({ title, intro, fields, submitLabel = 'שמירה', danger = false, onSubmit }) {
  const root = $('#modalRoot');
  const fieldHtml = f => {
    const id = 'f_' + f.name;
    const req = f.required ? 'required' : '';
    const val = f.value ?? '';
    if (f.type === 'checkbox') {
      return `<label class="check"><input type="checkbox" id="${id}" name="${f.name}" ${val ? 'checked' : ''}/> ${esc(f.label)}</label>`;
    }
    let input;
    if (f.type === 'textarea') {
      input = `<textarea id="${id}" name="${f.name}" ${req} placeholder="${esc(f.placeholder ?? '')}">${esc(val)}</textarea>`;
    } else if (f.type === 'select') {
      input = `<select id="${id}" name="${f.name}">${f.options.map(([v, l]) =>
        `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    } else {
      input = `<input type="${f.type ?? 'text'}" id="${id}" name="${f.name}" value="${esc(val)}" ${req}
        placeholder="${esc(f.placeholder ?? '')}" ${f.type === 'number' ? 'step="1"' : ''}/>`;
    }
    return `<label for="${id}">${esc(f.label)}${f.required ? ' *' : ''}</label>${input}${f.hint ? `<div class="muted small">${esc(f.hint)}</div>` : ''}`;
  };

  root.innerHTML = `
    <div class="modal-backdrop">
      <form class="modal" novalidate>
        <h2>${esc(title)}</h2>
        ${intro ? `<p class="muted" style="margin-top:0">${intro}</p>` : ''}
        ${fields.map(fieldHtml).join('')}
        <div class="actions">
          <button type="submit" class="btn ${danger ? 'danger' : 'primary'}">${esc(submitLabel)}</button>
          <button type="button" class="btn" data-close>ביטול</button>
        </div>
      </form>
    </div>`;
  const form = $('form', root);
  const close = () => { root.innerHTML = ''; };
  $('[data-close]', root).onclick = close;
  $('.modal-backdrop', root).addEventListener('mousedown', e => {
    if (e.target.classList.contains('modal-backdrop')) close();
  });
  setTimeout(() => $('input:not([type=checkbox]), textarea', form)?.focus(), 50);

  form.onsubmit = async e => {
    e.preventDefault();
    const values = {};
    for (const f of fields) {
      const el = form.elements[f.name];
      values[f.name] = f.type === 'checkbox' ? el.checked : el.value.trim();
      if (f.required && !values[f.name]) { toast(`נא למלא: ${f.label}`, 'error'); el.focus(); return; }
    }
    const btn = $('button[type=submit]', form);
    btn.disabled = true; btn.textContent = 'שומר...';
    try {
      await onSubmit(values);
      close();
    } catch (err) {
      console.error(err);
      btn.disabled = false; btn.textContent = submitLabel;
    }
  };
}

// חלון אישור פשוט (במקום confirm של הדפדפן)
function confirmBox(title, text, okLabel = 'מחיקה') {
  return new Promise(resolve => {
    openForm({ title, intro: esc(text), fields: [], submitLabel: okLabel, danger: true, onSubmit: async () => resolve(true) });
    $('#modalRoot [data-close]').addEventListener('click', () => resolve(false));
  });
}
