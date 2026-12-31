// =====================================================================
// app.js - ניתוב בין מסכים + התחברות
// =====================================================================

function setPage({ title, back = null }) {
  $('#pageTitle').textContent = title;
  document.title = title === 'יומן אחזקה' ? title : `${title} · יומן אחזקה`;
  const bb = $('#backBtn');
  bb.hidden = !back;
  bb.onclick = () => { location.hash = back; };
}

let routeSeq = 0;
async function route() {
  const seq = ++routeSeq;
  $('#modalRoot').innerHTML = '';
  $('#logoutBtn').hidden = !currentUser;
  if (!currentUser) return screenAuth();

  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  const keepScroll = window.scrollY;
  app().innerHTML = '<div class="loading">טוען...</div>';
  try {
    switch (parts[0] || 'home') {
      case 'home': await screenHome(); break;
      case 'building': await screenBuilding(parts[1]); break;
      case 'infra': await screenInfra(); break;
      case 'type': await screenType(parts[1]); break;
      case 'floor': await screenPlace(null, parts[1]); break;
      case 'general': await screenPlace(parts[1], null); break;
      case 'item': await screenItem(parts[1]); break;
      case 'vendors': await screenVendors(); break;
      case 'documents': await screenDocuments(); break;
      default: location.hash = '#/';
    }
  } catch (err) {
    console.error(err);
    if (seq === routeSeq) app().innerHTML = '<div class="empty"><div class="big">⚠️</div>משהו השתבש בטעינה.<br><a href="#/">חזרה למסך הראשי</a></div>';
  }
  // אחרי פעולה באותו מסך (למשל הזזת קומה) שומרים על מיקום הגלילה
  if (seq === routeSeq) window.scrollTo(0, lastPath === location.hash ? keepScroll : 0);
  lastPath = location.hash;
}
let lastPath = null;

window.addEventListener('hashchange', route);

$('#logoutBtn').onclick = async () => {
  if (await confirmBox('התנתקות', 'להתנתק מהמערכת?', 'התנתקות')) await sb.auth.signOut();
};

sb.auth.onAuthStateChange((event, session) => {
  const prev = currentUser?.id;
  currentUser = session?.user ?? null;
  if (event === 'INITIAL_SESSION' || prev !== currentUser?.id) setTimeout(route, 0);
});
