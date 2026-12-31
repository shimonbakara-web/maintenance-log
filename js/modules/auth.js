// =====================================================================
// auth.js - בלוק התחברות והרשמה
// =====================================================================

function screenAuth() {
  setPage({ title: 'יומן אחזקה' });
  let mode = 'login';
  const render = () => {
    app().innerHTML = `
      <div class="card auth-box">
        <h2 style="margin-top:0">${mode === 'login' ? 'התחברות' : 'הרשמה'}</h2>
        <form id="authForm">
          <label>מייל</label><input name="email" type="email" required autocomplete="email" />
          <label>סיסמה</label><input name="password" type="password" required minlength="6"
            autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" />
          <div class="actions"><button class="btn primary block">${mode === 'login' ? 'כניסה' : 'יצירת משתמש'}</button></div>
        </form>
        <p class="small muted" style="text-align:center">
          ${mode === 'login' ? 'פעם ראשונה? <a href="#" data-act="toggle">הרשמה</a>' : 'כבר רשום? <a href="#" data-act="toggle">התחברות</a>'}
        </p>
      </div>`;
    $('#authForm').onsubmit = async e => {
      e.preventDefault();
      const { email, password } = e.target.elements;
      const btn = e.target.querySelector('button'); btn.disabled = true;
      const fn = mode === 'login' ? sb.auth.signInWithPassword : sb.auth.signUp;
      const { data, error } = await fn.call(sb.auth, { email: email.value.trim(), password: password.value });
      btn.disabled = false;
      if (error) return toast(error.message === 'Invalid login credentials' ? 'מייל או סיסמה שגויים' : error.message, 'error');
      if (mode === 'signup' && !data.session) {
        toast('נשלח אליך מייל אישור. אשר אותו וחזור להתחבר.');
        mode = 'login'; render();
      }
    };
  };
  bindActions({ toggle: () => { mode = mode === 'login' ? 'signup' : 'login'; render(); } });
  render();
}
