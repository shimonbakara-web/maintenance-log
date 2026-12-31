// =====================================================================
// icons.js - ספריית הלוגואים: התאמת לוגו לפי מילים בעברית
// הלוגואים עצמם מגיעים מ-Tabler Icons (נטען ב-index.html)
// =====================================================================

// [לוגו, מילים שמתאימות לו]. מילה מזוהה גם בתחילת מילה ארוכה יותר ("מחסן" מזהה "מחסנים")
const ICON_LIBRARY = [
  ['elevator', 'מעלית מעליות מעלון'],
  ['engine', 'משאבה משאבת משאבות מנוע'],
  ['droplet', 'מים מז ברז'],
  ['droplets', 'רטיבות נזילה נזילות הצפה לחות'],
  ['cylinder', 'מאגר מיכל דוד בויילר'],
  ['umbrella', 'איטום גשם זיפות'],
  ['bath', 'אינסטלציה אינסטלטור צנרת צינור אמבטיה מקלחת'],
  ['ripple', 'ביוב ניקוז שוחה בור'],
  ['bucket-droplet', 'דליפה דלי שאיבה'],
  ['toilet-paper', 'שירותים אסלה'],
  ['bolt', 'חשמל מתח'],
  ['circuit-switch-open', 'לוח|חשמל ארון|חשמל מפסק ממסר'],
  ['plug', 'שקע תקע'],
  ['plug-connected', 'טעינה עמדת|טעינה'],
  ['battery-charging', 'גנרטור מצבר סוללה אל|פסק'],
  ['solar-panel', 'סולארי סולארית קולטים קולט'],
  ['bulb', 'תאורה נורה מנורה אור'],
  ['alarm-smoke', 'גילוי|אש גלאי עשן'],
  ['emergency-bed', 'אלונקה'],
  ['lamp', 'תאורת|חירום פנס'],
  ['flame', 'אש להבה הסקה'],
  ['fire-extinguisher', 'כיבוי מטף ספרינקלר מתז הידרנט'],
  ['bell', 'אזעקה פעמון צופר'],
  ['door', 'דלת'],
  ['door-exit', 'יציאה יציאת יציאות מילוט'],
  ['window', 'חלון חלונות תריס'],
  ['lock', 'מנעול נעילה'],
  ['key', 'מפתח'],
  ['phone-call', 'אינטרקום'],
  ['device-landline-phone', 'טלפון'],
  ['device-cctv', 'מצלמה מצלמת מצלמות אבטחה'],
  ['wifi', 'אינטרנט תקשורת'],
  ['server', 'שרת מחשב'],
  ['antenna-bars-5', 'אנטנה סלולר'],
  ['cpu', 'בקר בקרה'],
  ['wind', 'אוורור אויר אוויר'],
  ['propeller', 'מפוח מאוורר ונטה'],
  ['air-conditioning', 'מיזוג מזגן מזגנים'],
  ['snowflake', 'קירור צילר'],
  ['temperature', 'חימום טמפרטורה'],
  ['gas-station', 'דלק סולר'],
  ['flask', 'גז חומרים'],
  ['gauge', 'מונה שעון לחץ מד'],
  ['hammer', 'בינוי בנייה בניה שיפוץ'],
  ['wall', 'קיר טיח סדק'],
  ['paint', 'צבע צביעה'],
  ['layout-grid', 'ריצוף חיפוי מרצפת אריח'],
  ['home-up', 'גג גגות'],
  ['stairs', 'מדרגות מדרגה חדר|מדרגות'],
  ['ladder', 'סולם'],
  ['sofa', 'לובי כניסה'],
  ['armchair', 'ריהוט כיסא ספסל'],
  ['users', 'מועדון דיירים אסיפות'],
  ['building-arch', 'מרפסת גלריה'],
  ['package', 'מחסן אחסון'],
  ['building-warehouse', 'חדר|מכונות חדר|טכני'],
  ['home', 'דירה דירות בית'],
  ['building-skyscraper', 'חזית מעטפת'],
  ['parking', 'חניון חניה חנייה חניות'],
  ['car', 'רכב מכונית'],
  ['bike', 'אופניים קורקינט'],
  ['barrier-block', 'שער מחסום'],
  ['fence', 'גדר מעקה'],
  ['walk', 'רחבה שביל מדרכה'],
  ['road', 'כביש אספלט'],
  ['sign-right', 'שילוט שלט'],
  ['wheelchair', 'נגישות נכים רמפה'],
  ['alert-triangle', 'בטיחות מפגע סכנה'],
  ['shield-check', 'ביטחון שמירה שומר ממ"ד מקלט'],
  ['first-aid-kit', 'עזרה|ראשונה דפיברילטור'],
  ['plant-2', 'גינון גינה גן השקיה'],
  ['tree', 'עץ עצים גיזום'],
  ['fountain', 'מזרקה'],
  ['swimming', 'בריכה'],
  ['barbell', 'כושר'],
  ['baby-carriage', 'עגלה עגלות ילדים משחקים'],
  ['trash', 'פח פחים אשפה זבל'],
  ['recycle', 'מחזור מיחזור'],
  ['spray', 'ניקיון ניקוי'],
  ['bug', 'הדברה מזיקים חרקים'],
  ['wash-machine', 'כביסה'],
  ['mailbox', 'דואר'],
  ['volume', 'רעש'],
  ['mood-sick', 'ריח'],
  ['tools', 'תחזוקה כללית תיקון'],
  ['settings', 'מכונה ציוד מערכת'],
  ['dots', 'אחר שונות'],
].map(([icon, words]) => ({ icon, words: words.split(' ').map(w => normHe(w.replace('|', ' '))) }));

const ICON_FALLBACK = 'category';

// מאחד אותיות סופיות, כדי ש"מחסן" יתאים ל"מחסנים"
function normHe(s) {
  return String(s ?? '').trim().toLowerCase()
    .replace(/[ךםןףץ]/g, c => ({ 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' }[c]));
}

// עד כמה המילה מתאימה לטקסט (0 = לא מתאימה)
function wordScore(text, word) {
  if (word.includes(' ')) return text.includes(word) ? word.length + 10 : 0;
  // בלי הה"א הסופית, כדי ש"משאבה" תתאים ל"משאבות"
  const stem = word.length > 3 ? word.replace(/ה$/, '') : word;
  for (const t of text.split(/[\s/,()\-–]+/)) {
    for (const v of [t, t.replace(/^[והבלשמ]/, '')]) {
      if (v === word) return word.length + 1;
      if (stem.length >= 3 && v.startsWith(stem)) return stem.length;
    }
  }
  return 0;
}

// לוגואים מתאימים לשם, מהמתאים ביותר
function suggestIcons(name) {
  const text = normHe(name);
  if (!text) return [];
  return ICON_LIBRARY
    .map(x => ({ icon: x.icon, score: Math.max(...x.words.map(w => wordScore(text, w))) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(x => x.icon);
}

// הלוגו של סוג. לסוגים ישנים נשמר אימוג'י, ולהם מתאימים לוגו לפי השם
function typeIcon(type) {
  if (/^[a-z][a-z0-9-]*$/.test(type.icon ?? '')) return type.icon;
  return suggestIcons(type.name)[0] ?? ICON_FALLBACK;
}

const iconHtml = icon => `<i class="ti ti-${esc(icon)}" aria-hidden="true"></i>`;
