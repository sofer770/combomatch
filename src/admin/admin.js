/* דף הניהול. העיצוב, המבנה והפעולות זהים לדף הניהול של עלה סטודיו. */
import '@fontsource/heebo/hebrew-400.css';
import '@fontsource/heebo/hebrew-600.css';
import '@fontsource/heebo/hebrew-800.css';
import '@fontsource/heebo/latin-400.css';
import '@fontsource/heebo/latin-600.css';
import '@fontsource/heebo/latin-800.css';
import './admin.css';
import { CV } from '../usage/track.js';
import { ADMIN_LOCK, fetchAllDaily, getAdminKey, lockToken, setAdminKey, setAdminMode, unlockToken } from '../analytics';

/* הגרסה של הקוד ב-public/stats-apps-script.gs (VER) */
const SHEET_VER = 2;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CFG = CV.CFG, SK = 'combomatch:adm';
const toast = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); };
const copy = (t) => navigator.clipboard.writeText(t).then(() => toast('הועתק'), () => toast('לא ניתן להעתיק'));
const sess = { get() { try { return JSON.parse(sessionStorage.getItem(SK)); } catch (e) { return null; } }, set(v) { sessionStorage.setItem(SK, JSON.stringify(v)); }, del() { sessionStorage.removeItem(SK); } };
const back = '<a class="back" href="./">‹ חזרה</a>';

/* ---------- שם משתמש וסיסמה ---------- */
let remote = null;
const post = (body) => fetch(CFG.STATS_URL, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json());
const fetchRemote = (c) => post({ action: 'stats', user: c.u, pass: c.p });
/* מפתח המונה (GoatCounter) שמור מוצפן בסיסמת המנהל: בקוד, או במכשיר הזה אחרי החלפת סיסמה */
const unlock = (p) => unlockToken(p, CV.st.get('lock') || ADMIN_LOCK);
const relock = async (p) => { const k = getAdminKey(); if (k) CV.st.set('lock', await lockToken(k, p)); };
/* למה הכניסה נכשלה: סיסמה שגויה, או תקלה בגיליון */
let failure = '';
const BAD = 'שם המשתמש או הסיסמה שגויים';
async function check(c) {
  failure = BAD;
  if (CFG.STATS_URL) {
    const r = await fetchRemote(c).catch(() => null);
    if (r && r.ok) { remote = r; if (getAdminKey()) await relock(c.p); else { const k = await unlock(c.p); if (k) setAdminKey(k); } return true; }
    if (r && r.error === 'bad') return false;
    failure = r && r.error === 'server'
      ? 'הסיסמה נכונה, אבל הגיליון החזיר שגיאה: ' + r.msg
      : 'הגיליון לא ענה, ולכן אי אפשר לבדוק את הסיסמה. ייתכן שחסרה הרשאה בקוד הגיליון.';
  }
  if (String(c.u).trim().toLowerCase() !== CV.st.get('adminUser', 'admin').toLowerCase()) return false;
  const k = await unlock(c.p); if (!k) return false;
  setAdminKey(k); return true;
}
async function change(c, nu, np) {
  if (!(await check(c))) return failure === BAD ? 'שם המשתמש או הסיסמה הנוכחיים שגויים' : failure;
  if (CFG.STATS_URL) {
    const r = await post({ action: 'setpass', user: c.u, pass: c.p, newuser: nu, newpass: np }).catch(() => null);
    if (!r || !r.ok) return 'לא ניתן לעדכן את הפרטים בגיליון. בדקו את החיבור ונסו שוב.';
  }
  CV.st.set('adminUser', nu); await relock(np); sess.set({ u: nu, p: np }); return '';
}

/* ---------- כניסה ---------- */
function pageLogin() {
  $('#app').innerHTML = back + `<form id="lf" class="box login"><h1 style="font-size:26px;margin-top:4px">כניסת מנהל</h1>
    <label class="f" for="lu">שם משתמש</label><input id="lu" class="inp" autocomplete="username" dir="auto" required>
    <label class="f" for="lp">סיסמה</label><input id="lp" class="inp" type="password" autocomplete="current-password" required>
    <p id="lerr" role="alert" style="color:var(--bad);min-height:1.4em;margin:8px 0"></p>
    <button class="btn" type="submit">כניסה</button>
    <p class="muted small">הכניסה מסמנת את המכשיר כמכשיר מנהל, והפעילות ממנו לא נספרת בסטטיסטיקה.${CFG.STATS_URL ? '' : ' שם המשתמש הוא admin, והסיסמה היא הסיסמה הקצרה הקיימת.'}</p></form>`;
  $('#lu').focus();
  $('#lf').onsubmit = async (e) => {
    e.preventDefault(); const c = { u: $('#lu').value.trim(), p: $('#lp').value }, b = $('#lf button'); b.disabled = true; $('#lerr').textContent = '';
    const ok = await check(c); b.disabled = false;
    if (ok) { sess.set(c); setAdminMode(true); if (!CV.isAdminDevice()) CV.setAdminDevice(true); pageStats(); } else { $('#lerr').textContent = failure; $('#lp').select(); }
  };
}

/* ---------- סיכום ---------- */
const fmtDay = (k) => { const [y, m, d] = String(k).split('-'); return d + '/' + m + '/' + y; };
const fmtDot = (k) => fmtDay(k).replace(/\//g, '.');
const fmtTime = (t) => { const d = new Date(+t); return fmtDot(CV.dayKey(d)) + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
async function aggregate(events, adminHashes) {
  const adm = {}; events.forEach((e) => { if (e[3] === 'admin') adm[e[2]] = 1; else if (e[3] === 'unadmin') delete adm[e[2]]; });
  if (CV.isAdminDevice()) adm[CV.deviceId()] = 1;
  const H = {}; for (const e of events) if (e[3] === 'login') { const em = String(e[4]).toLowerCase(); if (em && !(em in H)) H[em] = adminHashes.includes(await CV.emailHash(em)); }
  events = events.filter((e) => !adm[e[2]] && !(e[3] === 'login' && H[String(e[4]).toLowerCase()]));
  const D = {}, devs = {}, srcDev = {}, users = {}, acts = {}, devTypes = {}, opensBy = {}, cons = [], asked = new Set();
  const day = (k) => D[k] || (D[k] = { vis: new Set(), neu: 0, opens: 0, icon: 0, inst: 0, reg: 0 });
  let first = Infinity;
  for (const e of events) {
    const [t, dRaw, did, type, a, b, c] = e, d = typeof dRaw === 'string' && /^\d{4}-\d\d-\d\d$/.test(dRaw) ? dRaw : CV.dayKey(new Date(+t));
    if (type !== 'admin' && type !== 'unadmin') first = Math.min(first, +t || Infinity);
    if (type === 'open') {
      const x = day(d); x.vis.add(did); x.opens++; if (String(c).includes('i')) x.icon++; if (String(c).includes('I')) x.inst++;
      if (!devs[did]) { devs[did] = { first: d, src: a || 'direct' }; devTypes[b || '?'] = (devTypes[b || '?'] || 0) + 1; }
      if (String(c).includes('n')) x.neu++;
      (opensBy[did] || (opensBy[did] = [])).push({ t: +t, dev: b || '', icon: String(c).includes('i') });
    } else if (type === 'install') day(d).inst++;
    else if (type === 'login') {
      const em = String(a).toLowerCase(); if (!em) continue;
      const u = users[em] || (users[em] = { email: em, name: b, first: +t, firstDay: d, last: +t, count: 0, logins: [], devs: {} });
      u.logins.push(+t); u.devs[did] = Math.min(u.devs[did] || Infinity, +t); u.last = Math.max(u.last, +t); if (+t < u.first) { u.first = +t; u.firstDay = d; } if (b) u.name = b;
    } else if (type === 'act' && a === 'mailAsk') asked.add(String(b).toLowerCase());
    else if (type === 'act') acts[a] = (acts[a] || 0) + 1;
    else if (type === 'consent' || type === 'unsub') cons.push([+t, String(a).toLowerCase(), type === 'consent' && String(b) === '1']);
  }
  /* רשימת הכניסות של כל נרשם: הכניסות עם Google, ועוד כל פתיחה של האפליקציה מהמכשירים שבהם נכנס */
  Object.values(users).forEach((u) => {
    const L = u.logins.map((t) => ({ t, g: true, dev: '', icon: false }));
    for (const [did, t0] of Object.entries(u.devs)) for (const o of opensBy[did] || []) {
      if (o.t < t0 - 15 * 60 * 1000) continue;
      const near = L.find((x) => Math.abs(x.t - o.t) < 15 * 60 * 1000); if (near) { near.dev = near.dev || o.dev; near.icon = near.icon || o.icon; continue; }
      L.push({ t: o.t, g: false, dev: o.dev, icon: o.icon });
    }
    L.sort((a, b) => b.t - a.t); u.visits = L; u.count = L.length; u.last = Math.max(u.last, L.length ? L[0].t : 0);
    day(u.firstDay).reg++;
  });
  Object.values(devs).forEach((v) => { (srcDev[v.src] = srcDev[v.src] || []).push(v.first); });
  cons.sort((x, y) => x[0] - y[0]).forEach(([, em, v]) => { if (users[em]) users[em].mail = v; });
  asked.forEach((em) => { if (users[em]) users[em].asked = true; });
  return { D, devs, srcDev, users, acts, devTypes, first: first === Infinity ? Date.now() : first };
}
const SRC_HE = { direct: 'קישור ישיר (בלי סימון מקור)', facebook: 'פייסבוק', 'facebook.com': 'פייסבוק', instagram: 'אינסטגרם', 'instagram.com': 'אינסטגרם', google: 'Google', 'google.com': 'חיפוש Google', 'google.co.il': 'חיפוש Google', whatsapp: 'וואטסאפ', newsletter: 'ניוזלטר', youtube: 'יוטיוב', 'youtube.com': 'יוטיוב', 'el-habriut.co.il': 'אתר המרכז לבריאות טבעית' };
const ACT_HE = { check: 'בדיקות צירוף', saveMeal: 'ארוחות שנשמרו', ownFood: 'מזונות אישיים שנוספו', export: 'ייצוא ל-PDF', share: 'שיתופים' };
const ST_HE = { new: 'חדש', act: 'פעיל', off: 'לא פעיל' };
const DAY = 864e5;
const status = (u) => (Date.now() - u.first < 7 * DAY ? 'new' : Date.now() - u.last < 30 * DAY ? 'act' : 'off');
let filt = 'all', usort = ['first', -1];

/* ---------- עדכון לנרשמים במייל ---------- */
const SITE = location.origin + location.pathname.replace(/admin\.html$/, '');
const DRAFT0 = () => ({ id: 'c' + Date.now().toString(36), subject: 'חדש ב-ComboMatch', ad: true, title: 'יש חדש באפליקציה 🎉', body: 'שלום {שם},\n\nרצינו לספר לך מה הוספנו ל-ComboMatch:\n\nכאן כותבים מה חדש ולמה זה שימושי.\n\nמוזמנים לנסות ולספר לנו מה דעתכם!', img: '', btn: 'לנסות עכשיו', url: SITE });
const draft = () => { const d = CV.st.get('mailDraft', null); return d && d.id ? d : DRAFT0(); };
function mailRich(body, fill) {
  var F = "font-family:'Heebo',Arial,Helvetica,sans-serif;", sec = 0;
  /* מפרקים לשורות לפי סוג: כותרת (##), קו (---), תמונה, רשימה, טקסט. כל מה שאחרי כותרת עד הכותרת הבאה נכנס לכרטיס צבעוני */
  var tp = function (l) { var s = l.trim(); if (!s) return ''; if (/^##\s+/.test(s)) return 'h'; if (s === '---') return 'r'; if (/^!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)$/.test(s) || /^https?:\/\/\S+\.(?:png|jpe?g|gif|webp)$/i.test(s)) return 'i'; if (/^[-•]\s+/.test(s)) return 'l'; return 't'; };
  var bl = [], cur = [], ty = null;
  String(body || '').split('\n').forEach(function (l) { var t = tp(l); if (!t) { if (cur.length) bl.push({ t: ty, L: cur }); cur = []; ty = null; return; }
    if (t === 'h' || t === 'r' || t === 'i' || t !== ty) { if (cur.length) bl.push({ t: ty, L: cur }); cur = []; }
    cur.push(l.trim()); ty = t; if (t === 'h' || t === 'r' || t === 'i') { bl.push({ t: t, L: cur }); cur = []; ty = null; } });
  if (cur.length) bl.push({ t: ty, L: cur });
  var one = function (b) {
    if (b.t === 'r') return '<hr style="border:0;border-top:1px solid #E4E7EB;margin:22px 0">';
    if (b.t === 'i') { var m = b.L[0].match(/\((https?:\/\/[^\s)]+)\)$/), u = m ? m[1] : b.L[0]; return '<img src="' + esc(u) + '" alt="" width="100%" style="display:block;width:100%;height:auto;border-radius:12px;margin:2px 0 14px">'; }
    if (b.t === 'l') return '<table role="presentation" dir="rtl" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border-collapse:collapse">' + b.L.map(function (l) { return '<tr><td style="vertical-align:top;padding:0 0 6px 10px;color:#2F8A68;font-size:13px;line-height:27px">●</td><td style="padding:0 0 6px;' + F + 'font-size:16px;line-height:1.7;color:#1F2933">' + fill(l.replace(/^[-•]\s+/, '')) + '</td></tr>'; }).join('') + '</table>';
    return '<p style="margin:0 0 14px;' + F + 'font-size:16px;line-height:1.7;color:#1F2933">' + b.L.map(fill).join('<br>') + '</p>';
  };
  var out = '';
  for (var i = 0; i < bl.length; i++) {
    var b = bl[i];
    if (b.t !== 'h') { out += one(b); continue; }
    var inner = ''; while (i + 1 < bl.length && bl[i + 1].t !== 'h' && bl[i + 1].t !== 'r') inner += one(bl[++i]);
    var k = sec++ % 4, bg = ['#FFF4E6', '#EEF5FF', '#F5EFFF', '#EAF7F0'][k], ac = ['#B4501C', '#1D4ED8', '#6D28D9', '#1F7A55'][k];
    out += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:separate"><tr><td dir="rtl" style="background:' + bg + ';border-radius:18px;padding:20px 20px 6px;text-align:right">'
      + '<h2 style="margin:0 0 12px;' + F + 'font-size:21px;font-weight:800;line-height:1.35;color:' + ac + '">' + fill(b.L[0].replace(/^##\s+/, '')) + '</h2>' + inner + '</td></tr></table>';
  }
  return out;
}
function mailHtml(c, name) {
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  const fill = (t) => esc(t).replace(/\s*\{שם\}/g, first ? ' ' + esc(first) : '').replace(/^ /, '').replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>');
  const paras = mailRich(c.body, fill);
  return '<!DOCTYPE html><html dir="rtl" lang="he"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;700;800&display=swap" rel="stylesheet"><style>body,table,td,p,h1,h2,a,div,span,b{font-family:\'Heebo\',Arial,Helvetica,sans-serif}</style></head><body style="margin:0;background:#F4EFE6;font-family:\'Heebo\',Arial,Helvetica,sans-serif"><div style="max-width:600px;margin:0 auto;padding:24px 14px" dir="rtl">'
    + '<div style="text-align:center;padding:8px 0 18px"><img src="' + SITE + 'icons/icon-192.png" width="64" height="64" alt="" style="border-radius:16px"><div style="font-size:22px;font-weight:800;color:#174A37;margin-top:6px">ComboMatch</div><div style="font-size:14px;color:#2F8A68">שילובי וצירופי מזון</div></div>'
    + '<div style="background:#fff;border-radius:16px;padding:26px 24px;text-align:right">' + (c.img ? '<img src="' + esc(c.img) + '" alt="" style="display:block;width:100%;height:auto;border-radius:12px;margin:0 0 22px">' : '') + (c.title ? '<h1 style="margin:0 0 16px;font-size:26px;font-weight:800;line-height:1.3;color:#174A37">' + fill(c.title) + '</h1>' : '') + paras
    + '<div style="text-align:center;margin:10px 0 4px"><a href="' + esc(c.url || SITE) + '" target="_blank" style="display:inline-block;background:#2F8A68;color:#fff;text-decoration:none;font-weight:bold;font-size:17px;padding:13px 30px;border-radius:999px">' + esc(c.btn || 'לנסות עכשיו') + '</a></div></div>'
        + '<p style="font-size:12px;line-height:1.6;color:#6B7280;text-align:center;margin:18px 8px 0">קיבלת את המייל הזה כי נרשמת ל-ComboMatch.<br><a href="#" style="color:#6B7280">להסרה מרשימת העדכונים לחצו כאן</a></p></div></body></html>';
}
const fmtShort = (t) => { const d = new Date(+t); return fmtDot(CV.dayKey(d)) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function mailSection(users, isRemote) {
  const no = users.filter((u) => u.mail === false);
  let h = '<h2>📧 עדכון לנרשמים</h2>';
  if (!isRemote) return h + '<div class="alert warn">שליחת עדכונים עובדת רק כשדף המנהל מחובר לגיליון הסטטיסטיקה.</div>';
  const M = remote && remote.mail, ver = (remote && remote.ver) || 1;
  if (!M) return h + '<div class="alert warn">הגיליון מחובר, אבל שירות המיילים לא ענה. לחצו ↻ רענון.</div>';
  const c = draft(), camp = (M.campaigns || []).find((x) => x.id === c.id), got = new Set(camp ? camp.to.map((x) => x.toLowerCase()) : []);
  const list = users.filter((u) => u.mail !== false);
  h += `<div class="kpis">${[[users.length - no.length, 'יקבלו עדכונים'], [no.length, 'הסירו את עצמם'], [M.quota < 0 ? '?' : M.quota, 'מיילים שנותרו לשליחה היום']].map(([n, t]) => `<div class="kpi"><b>${n}</b><span>${t}</span></div>`).join('')}</div>
  <p class="muted small" style="margin:0 0 8px">העדכון נשלח לכל הנרשמים, חוץ ממי שהסיר את עצמו מהרשימה. בכל מייל יש קישור להסרה, ומי שלוחץ עליו לא יקבל יותר עדכונים.</p>
  <div class="box"><div class="mgrid"><div>
    <label class="f" for="msub" style="margin-top:0">נושא המייל</label><input id="msub" class="inp" data-m="subject" value="${esc(c.subject)}">
    <label class="chk"><input type="checkbox" id="mad" ${c.ad ? 'checked' : ''}><span>להוסיף "פרסומת:" בתחילת הנושא (מומלץ לפי חוק הספאם כשהתוכן שיווקי)</span></label>
    <label class="f" for="mtitle">כותרת בתוך המייל</label><input id="mtitle" class="inp" data-m="title" value="${esc(c.title)}">
    <div style="display:flex;align-items:flex-end;gap:8px"><label class="f" for="mbody" style="flex:1">תוכן</label><button type="button" class="btn ghost" id="mbold" title="הדגשה" style="padding:4px 14px;font-weight:800">B הדגשה</button></div><textarea id="mbody" class="inp" data-m="body">${esc(c.body)}</textarea>
    <p class="muted small" style="margin:4px 0 0">{שם} מוחלף בשם הפרטי של כל נמען. שורה ריקה מתחילה פסקה חדשה. להדגשה: מסמנים מילים ולוחצים "B הדגשה" (או Ctrl+B).<br><b>עיצוב:</b> שורה שמתחילה ב-<code>## </code> היא כותרת של סעיף. שורות שמתחילות ב-<code>- </code> הן רשימה. קישור לתמונה בשורה נפרדת מוצג כתמונה. <code>---</code> בשורה נפרדת הוא קו מפריד. התצוגה המקדימה מימין מראה איך זה ייראה.</p>
    <label class="f" for="mimg">תמונה ראשית בראש המייל (קישור, לא חובה)</label><input id="mimg" class="inp" dir="ltr" data-m="img" placeholder="https://..." value="${esc(c.img)}">
    <p class="muted small" style="margin:4px 0 0">קישור לתמונה שכבר נמצאת באינטרנט, למשל תמונה מהאתר שלך.</p>
    <div class="two" style="gap:10px"><div><label class="f" for="mbtn">טקסט הכפתור</label><input id="mbtn" class="inp" data-m="btn" value="${esc(c.btn)}"></div><div><label class="f" for="murl">קישור הכפתור</label><input id="murl" class="inp" dir="ltr" data-m="url" value="${esc(c.url)}"></div></div>
    ${ver < SHEET_VER ? '<div class="alert warn small" style="margin-top:12px"><b>צריך לעדכן את הקוד בגיליון פעם אחת</b>, כדי שכל האפשרויות בדף יעבדו: <button type="button" class="linkbtn" id="gscopy3">העתקת הקוד החדש</button>, להדביק ב-Apps Script במקום כל הקוד הקיים, לשמור (Ctrl+S), ואז פריסה ← ניהול פריסות ← עיפרון ← גרסה: גרסה חדשה ← פריסה. בסוף לוחצים כאן ↻ רענון.</div>' : ''}<div class="f">נמענים <span class="muted small" id="mcnt"></span></div>
    <div class="btns">${[['all', 'כולם'], ['new', 'חדשים'], ['act', 'פעילים'], ['none', 'ניקוי']].map(([k, l]) => `<button class="btn ghost" data-rsel="${k}" aria-pressed="${k === 'all' && list.length ? 'true' : 'false'}">${l}</button>`).join('')}</div>
    <div class="rlist">${list.length ? list.map((u) => `<label class="${got.has(u.email) ? 'done' : ''}"><input type="checkbox" data-r="${esc(u.email)}" data-n="${esc(u.name || '')}" data-st="${u.st}" ${got.has(u.email) ? 'disabled' : 'checked'}><span dir="ltr">${esc(u.email)}</span><span>${esc(u.name || '')}</span>${got.has(u.email) ? '<span class="tag act" style="margin-inline-start:auto">נשלח</span>' : ''}</label>`).join('') : '<p class="muted small">עדיין אין נרשמים שאפשר לשלוח להם עדכון.</p>'}</div>
    <div class="btns" style="margin-top:12px"><button class="btn sec" id="mtest">שליחת מייל ניסיון אליי</button><button class="btn" id="msend">שליחה</button><button class="btn ghost" id="mnew">עדכון חדש</button></div>
    <p class="muted small" id="mres" role="status"></p>
    <p class="muted small">חשבון Gmail רגיל שולח עד כ-100 מיילים ביום. אם יש יותר נמענים, השאר יישלחו אוטומטית בימים הבאים, בלי לעשות כלום.</p>
  </div><div><div class="f" style="margin-top:0">תצוגה מקדימה</div><iframe class="mprev" id="mprev" title="תצוגה מקדימה של המייל"></iframe></div></div></div>`;
  const cs = (M.campaigns || []).slice().sort((a, b) => (b.last || 0) - (a.last || 0));
  if (cs.length) h += `<div class="box tblw"><h3 style="margin-top:0">עדכונים שנשלחו</h3><table><thead><tr><th>נושא</th><th>נשלחו</th><th>ממתינים (יישלחו אוטומטית)</th><th>שליחה אחרונה</th></tr></thead><tbody>${cs.map((x) => `<tr><td>${esc(x.subject || x.id)}</td><td>${x.sent}</td><td>${x.pending}</td><td>${x.last ? fmtShort(x.last) : '-'}</td></tr>`).join('')}</tbody></table></div>`;
  return h;
}
function mailWire(c) {
  const gs3 = $('#gscopy3'); if (gs3) gs3.onclick = () => copyScript();
  if (!$('#mprev')) return;
  const cur = () => { const d = draft(); $$('[data-m]').forEach((el) => { d[el.dataset.m] = el.value; }); d.ad = $('#mad').checked; return d; };
  const prev = () => { const d = cur(); CV.st.set('mailDraft', d); $('#mprev').srcdoc = mailHtml(d, 'דנה'); };
  const cnt = () => { $('#mcnt').textContent = '(' + $$('[data-r]:checked').length + ' נבחרו)'; $('#msend').textContent = 'שליחה ל-' + $$('[data-r]:checked').length + ' נמענים'; };
  let tm = 0; $$('[data-m]').forEach((el) => { el.oninput = () => { clearTimeout(tm); tm = setTimeout(prev, 250); }; }); $('#mad').onchange = prev;
  const bold = () => {
    const t = $('#mbody'), a = t.selectionStart, b = t.selectionEnd, v = t.value;
    if (a === b) { toast('קודם מסמנים את המילים להדגשה'); t.focus(); return; }
    const sel = v.slice(a, b), on = /^\*\*[\s\S]*\*\*$/.test(sel), pre = v.slice(Math.max(0, a - 2), a) === '**' && v.slice(b, b + 2) === '**';
    if (pre) { t.value = v.slice(0, a - 2) + sel + v.slice(b + 2); t.setSelectionRange(a - 2, b - 2); }
    else if (on) { const x = sel.slice(2, -2); t.value = v.slice(0, a) + x + v.slice(b); t.setSelectionRange(a, a + x.length); }
    else { const m = sel.match(/^(\s*)([\s\S]*?)(\s*)$/); t.value = v.slice(0, a) + m[1] + '**' + m[2] + '**' + m[3] + v.slice(b); t.setSelectionRange(a + m[1].length, a + m[1].length + m[2].length + 4); }
    t.focus(); prev();
  };
  $('#mbold').onclick = bold;
  $('#mbody').addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B' || e.key === 'נ')) { e.preventDefault(); bold(); } });
  $$('[data-r]').forEach((el) => { el.onchange = cnt; });
  $$('[data-rsel]').forEach((b) => { b.onclick = () => {
    const k = b.dataset.rsel, box = $$('[data-r]:not(:disabled)');
    $$('[data-rsel]').forEach((x) => x.setAttribute('aria-pressed', x === b && k !== 'none' ? 'true' : 'false'));
    if (!box.length) { toast($$('[data-r]').length ? 'כל הנמענים כבר קיבלו את העדכון הזה' : 'עדיין אין נמענים'); return; }
    box.forEach((el) => { el.checked = k === 'all' || (k !== 'none' && el.dataset.st === k); }); cnt();
    const n = box.filter((el) => el.checked).length;
    toast(k === 'none' ? 'הבחירה נוקתה' : n ? 'נבחרו ' + n + ' נמענים' : 'אין נמענים ב' + (k === 'new' ? 'קבוצת החדשים' : 'קבוצת הפעילים'));
  }; });
  prev(); cnt();
  const mailPost = (body) => post({ action: 'mail', user: c.u, pass: c.p, ...body });
  const check = (d) => { if (!d.subject.trim() || !d.body.trim()) { toast('צריך נושא ותוכן'); return false; } return true; };
  $('#mtest').onclick = async () => {
    const d = cur(); if (!check(d)) return; const b = $('#mtest'); b.disabled = true; $('#mres').textContent = 'שולח מייל ניסיון...';
    const r = await mailPost({ test: true, c: d }).catch(() => null); b.disabled = false;
    $('#mres').textContent = r && r.ok ? '✓ מייל ניסיון נשלח אל ' + r.test + '. בדקו את תיבת הדואר (ואת תיקיית הספאם).' : 'השליחה נכשלה. ודאו שעדכנתם את הקוד בגיליון ואישרתם את ההרשאות.';
  };
  $('#msend').onclick = async () => {
    const d = cur(); if (!check(d)) return;
    const to = $$('[data-r]:checked').map((el) => ({ email: el.dataset.r, name: el.dataset.n }));
    if (!to.length) { toast('לא נבחרו נמענים'); return; }
    if (!confirm('לשלוח את העדכון "' + d.subject + '"' + ' אל ' + to.length + ' נמענים?')) return;
    const b = $('#msend'); b.disabled = true; $('#mres').textContent = 'שולח... זה יכול לקחת עד דקה או שתיים. לא לסגור את הדף.';
    const r = await mailPost({ c: d, to }).catch(() => null); b.disabled = false;
    if (!r || !r.ok) { $('#mres').textContent = 'השליחה נכשלה. נסו שוב, או בדקו שהקוד בגיליון מעודכן.'; return; }
    remote.mail = r.mail; toast('נשלחו ' + r.sent + ' מיילים');
    await pageStats();
    const m = $('#mres'); if (m) { m.textContent = '✓ נשלחו ' + r.sent + ' מיילים.' + (r.pending ? ' עוד ' + r.pending + ' יישלחו אוטומטית בימים הקרובים, כשתתחדש המכסה היומית.' : ''); m.scrollIntoView({ block: 'center' }); }
  };
  if ($('#mnew')) $('#mnew').onclick = () => { if (!confirm('להתחיל עדכון חדש? הטיוטה הנוכחית תימחק מהטופס.')) return; CV.st.set('mailDraft', DRAFT0()); pageStats(); };
}

/* העתקת קוד הגיליון. בהתקנה ראשונה נוצרת סיסמה התחלתית אקראית, כך שאין סיסמה קבועה וידועה */
async function copyScript(first) {
  let s; try { s = await fetch('stats-apps-script.gs', { cache: 'no-store' }).then((r) => { if (!r.ok) throw 0; return r.text(); }); } catch (e) { toast('לא ניתן לטעון את הקוד'); return; }
  if (first) {
    const p = startPass || (startPass = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''));
    s = s.replace('__START_PASS__', p);
    $('#gspass').innerHTML = 'הסיסמה ההתחלתית לגיליון: <code dir="ltr">' + p + '</code> (שם משתמש: <code>admin</code>). שמרו אותה.';
  }
  copy(s);
}
let startPass = '';

/* המונה הקודם (GoatCounter) סופר פתיחות והתקנות מנובמבר 2026. הוא משלים את הימים שלפני הגיליון */
async function counterDays() {
  if (!getAdminKey()) return null;
  return fetchAllDaily().catch(() => null);
}
function mergeCounter(A, days, isRemote) {
  const start = isRemote ? CV.dayKey(new Date(A.first)) : '9999', used = days.filter((x) => x.visits || x.installs);
  for (const x of used) {
    if (x.day > start) continue;
    const d = A.D[x.day];
    if (d) { d.opens = Math.max(d.opens, x.visits); d.inst = Math.max(d.inst, x.installs); }
    else A.D[x.day] = { vis: new Set(), neu: 0, opens: x.visits, icon: 0, inst: x.installs, reg: 0, old: true };
  }
  if (used.length) A.first = Math.min(A.first, +new Date(used.map((x) => x.day).sort()[0] + 'T12:00:00'));
}

async function pageStats(force) {
  const c = sess.get(); if (!c) return pageLogin();
  $('#app').innerHTML = back + '<h1>סטטיסטיקה - נתוני שימוש</h1><p class="muted">טוען נתונים...</p>';
  let events = CV.st.get('evlog', []), isRemote = false, err = '';
  if (CFG.STATS_URL) {
    if (!remote || force) remote = await fetchRemote(c).catch(() => null);
    if (remote && remote.ok) { events = remote.events || []; isRemote = true; }
    else err = remote && remote.error === 'bad' ? 'הפרטים לא אושרו על ידי הגיליון.' : 'לא ניתן להתחבר לגיליון הסטטיסטיקה. מוצגים רק נתוני המונה הקיים.';
  }
  const A = await aggregate(events, await adminHashes()), today = CV.dayKey();
  const old = await counterDays();
  if (old) mergeCounter(A, old, isRemote);
  const days30 = [...Array(30)].map((_, i) => CV.dayKey(new Date(Date.now() - i * DAY)));
  const in30 = new Set(days30), in7 = new Set(days30.slice(0, 7));
  const Z = () => ({ vis: new Set(), neu: 0, opens: 0, icon: 0, inst: 0, reg: 0 });
  const T = A.D[today] || Z();
  const allOpens = Object.values(A.D).reduce((a, v) => a + v.opens, 0), allInst = Object.values(A.D).reduce((a, v) => a + v.inst, 0);
  const users = Object.values(A.users).sort((a, b) => b.first - a.first);
  users.forEach((u) => { u.st = status(u); });
  const cnt = { all: users.length, new: users.filter((u) => u.st === 'new').length, act: users.filter((u) => u.st === 'act').length, off: users.filter((u) => u.st === 'off').length, d90: users.filter((u) => Date.now() - u.last >= 90 * DAY).length, d90x: users.filter((u) => Date.now() - u.last >= 90 * DAY && u.mail === false).length };
  const nDev = Object.keys(A.devs).length, known = isRemote || nDev > 0;
  const kpi = (n, t, s) => `<div class="kpi"><b>${n}</b><span>${t}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  const bar = (v, m) => `<span class="sbar"><i style="width:${m ? Math.max(v ? 6 : 0, v / m * 100) : 0}%"></i></span>`;
  const srcRows = Object.entries(A.srcDev).map(([s, ds]) => [s, ds.filter((d) => d === today).length, ds.filter((d) => in30.has(d)).length, ds.length]).sort((a, b) => b[3] - a[3]);
  const srcMax = Math.max(1, ...srcRows.map((r) => r[3]));
  const visMax = Math.max(1, ...days30.map((d) => (A.D[d] ? A.D[d].vis.size : 0)));
  const top = (o, n = 10) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
  const bars = (rows, lab) => { const m = Math.max(1, ...rows.map((r) => r[1])); return rows.length ? `<div class="bars">${rows.map(([k, v]) => `<div class="b"><span>${lab(k)}</span><span class="t"><i style="width:${v / m * 100}%"></i></span><b>${v}</b></div>`).join('')}</div>` : '<p class="muted">אין נתונים עדיין.</p>'; };
  const userRow = (u) => `<tr data-em="${esc(u.email)}" data-st="${u.st}" data-name="${esc(u.name || '')}" data-first="${u.first}" data-last="${u.last}" data-n="${u.count}" data-d90="${Date.now() - u.last >= 90 * DAY ? 1 : 0}" data-unsub="${u.mail === false ? 1 : 0}"><td dir="ltr" style="text-align:right">${esc(u.email)}</td><td>${esc(u.name || '')}</td><td>${fmtDot(u.firstDay)}</td><td>${fmtTime(u.last)}</td><td><button class="linkbtn small" data-vis="${esc(u.email)}" aria-expanded="false">(${u.count === 1 ? 'כניסה אחת' : u.count + ' כניסות'})</button></td><td><span class="tag ${u.st}">${ST_HE[u.st]}</span>${u.mail === false ? ' <span class="tag off" title="הסיר את עצמו מרשימת העדכונים">הוסר מהעדכונים</span>' : ''}</td><td><button class="btn ghost" data-udel="${esc(u.email)}" title="מחיקת הנרשם" aria-label="מחיקת ${esc(u.email)}" style="padding:4px 10px">🗑</button></td></tr>`;
  const site = location.origin + location.pathname.replace(/admin\.html$/, '');
  const firstDay = CV.dayKey(new Date(A.first));

  $('#app').innerHTML = back + `<h1>סטטיסטיקה - נתוני שימוש</h1>
  <p class="muted" style="margin-top:0">נתונים מ-${fmtDay(firstDay)} ועד היום · עודכן ${fmtTime(Date.now())}</p>
  ${CV.isAdminDevice() ? '<div class="alert">✓ המכשיר הזה מזוהה כמכשיר מנהל: הכניסות שלך ממנו לא נספרות. <button class="linkbtn" id="unAdmin">ביטול הסימון</button></div>' : '<div class="alert warn">המכשיר הזה אינו מסומן כמכשיר מנהל, והפעילות ממנו נספרת. <button class="linkbtn" id="reAdmin">סימון כמכשיר מנהל</button></div>'}
  ${isRemote ? '<div class="alert">📊 מחובר לגיליון הסטטיסטיקה: מוצגים נתוני כל המשתמשים מכל המכשירים.</div>' : `<div class="alert warn">${err ? esc(err) : 'מוצגות הפתיחות וההתקנות של כל המשתמשים, מהמונה הקיים. כדי לראות גם מבקרים, מקורות הגעה, נרשמים ומיילים, יש לחבר גיליון Google (הוראות בתחתית העמוד).'}</div>`}
  ${CFG.GOOGLE_CLIENT_ID ? '' : '<div class="alert warn">הכניסה עם Google עדיין לא הופעלה, ולכן אין נרשמים. האפליקציה פתוחה לכולם. הוראות בתחתית העמוד.</div>'}
  <div class="kpis">${kpi(known ? nDev : '-', 'מבקרים (מכשירים)', 'מכשירים שונים שפתחו את האפליקציה')}${kpi(allInst, 'התקנות', 'התקינו, או פתחו מהאייקון במסך הבית')}${kpi(users.length, 'נרשמו', 'נכנסו עם Google בפעם הראשונה')}${kpi(allOpens, 'פתיחות', 'סך כל הכניסות לאפליקציה')}</div>
  <h2>היום</h2>
  <div class="kpis">${kpi(T.old ? '-' : T.vis.size, 'מבקרים היום')}${kpi(T.old ? '-' : T.neu, 'מבקרים חדשים')}${kpi(T.inst, 'התקנות חדשות')}${kpi(T.opens, 'פתיחות')}</div>
  <h2>מאיפה הגיעו מבקרים חדשים</h2>
  <div class="box tblw"><table><thead><tr><th>מקור</th><th>היום</th><th>30 יום</th><th>מההתחלה</th><th>אחוז</th></tr></thead><tbody>
  ${srcRows.length ? srcRows.map((r) => `<tr><td>${esc(SRC_HE[r[0]] || r[0])}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]} ${bar(r[3], srcMax)}</td><td>${Math.round(r[3] / Math.max(1, nDev) * 100)}%</td></tr>`).join('') : '<tr><td colspan="5" class="muted">אין נתונים עדיין.</td></tr>'}
  </tbody></table><p class="muted small">טיפ: כשמשתפים קישור, הוסיפו לו ‎?src=facebook‎ (או כל שם אחר), כך: <span dir="ltr">${esc(site)}?src=facebook</span></p></div>
  <h2>30 הימים האחרונים</h2>
  <div class="box tblw"><table><thead><tr><th>תאריך</th><th>מבקרים</th><th>חדשים</th><th>פתיחות</th><th>מהאייקון</th><th>התקנות</th><th>נרשמו</th></tr></thead><tbody>
  ${days30.filter((d) => d >= firstDay).map((d) => { const x = A.D[d] || Z(); return `<tr${d === today ? ' class="today"' : ''}><td>${fmtDay(d)}</td><td>${x.old ? '-' : x.vis.size + ' ' + bar(x.vis.size, visMax)}</td><td>${x.old ? '-' : x.neu}</td><td>${x.opens}</td><td>${x.old ? '-' : x.icon}</td><td>${x.inst}</td><td>${x.reg}</td></tr>`; }).join('')}
  </tbody></table></div>
  <p class="muted small"><b>איך סופרים:</b> כל מכשיר מקבל מזהה אקראי ואנונימי. לא נשמרים כתובות IP או המזונות שנבדקו. "מבקר" הוא מכשיר שפתח את האפליקציה. "פתיחה" נספרת לכל היותר פעם ב-10 דקות לכל מכשיר. "התקנה" היא הפעם הראשונה שמכשיר פתח את האפליקציה מהאייקון במסך הבית (או אישר התקנה). "מקור" נקבע בביקור הראשון של המכשיר: לפי הקישור (למשל ‎?src=facebook‎) או לפי האתר שממנו הגיעו. וואטסאפ והודעות לא מוסרים את המקור, ולכן בוואטסאפ משתפים קישור שמסתיים ב-‎?src=whatsapp‎. בלי הסימון הם נספרים כ"קישור ישיר". "נרשמו" הם מי שנכנסו עם Google בפעם הראשונה באותו יום. מכשירי מנהל וחשבון המנהל לא נספרים. בימים שלפני חיבור הגיליון מוצגות רק הפתיחות וההתקנות מהמונה הקודם, והשאר מסומן ב-"-".</p>
  <h2>נרשמים</h2>
  <div class="kpis k3">${kpi(users.length, 'נרשמו בסך הכול')}${kpi(users.filter((u) => in7.has(u.firstDay)).length, 'נרשמו ב-7 הימים האחרונים')}${kpi(users.filter((u) => in30.has(u.firstDay)).length, 'נרשמו ב-30 הימים האחרונים')}</div>
  <div class="box">
   <div class="ubar"><div><div class="f" style="margin-top:0">הצגה</div><div class="segs" role="group" aria-label="סינון נרשמים">${[['all', 'הכול'], ['new', 'חדשים'], ['act', 'פעילים'], ['off', 'לא פעילים'], ['d90', 'לא נכנסו 3 חודשים'], ['d90x', '3 חודשים + הסירו את עצמם']].map(([k, l]) => `<button data-f="${k}" aria-pressed="${filt === k}">${l}<small>${cnt[k]}</small></button>`).join('')}</div></div>
    <div style="flex:1;min-width:220px"><label class="f" for="usq" style="margin-top:0">חיפוש לפי אימייל או שם</label><input id="usq" class="inp" type="search" dir="auto" autocomplete="off"></div>
    <div class="btns"><button class="btn ghost" id="ucopy">העתקת המיילים</button><button class="btn ghost" id="ucsv">הורדה לאקסל (CSV)</button><button class="btn sec" id="srefresh">↻ רענון</button></div></div>
   <div class="tblw"><table id="utbl"><thead><tr>${[['em', 'אימייל'], ['name', 'שם'], ['first', 'כניסה ראשונה'], ['last', 'כניסה אחרונה'], ['n', 'מספר כניסות'], ['st', 'מצב']].map(([k, l]) => `<th aria-sort="${usort[0] === k ? (usort[1] > 0 ? 'ascending' : 'descending') : 'none'}"><button class="thsort" data-us="${k}">${l}<span class="sar" aria-hidden="true">${usort[0] === k ? (usort[1] > 0 ? '▲' : '▼') : '↕'}</span></button></th>`).join('')}<th>מחיקה</th></tr></thead><tbody>
   ${users.length ? users.map(userRow).join('') : '<tr><td colspan="7" class="muted">עדיין אין נרשמים.</td></tr>'}
   </tbody></table></div><p class="muted small" id="ucount"></p>
   <p class="muted small">לחיצה על מספר הכניסות מציגה את התאריכים והשעות של כל הכניסות. כניסה נספרת כשהאפליקציה נפתחת, לכל היותר פעם ב-10 דקות.</p>
   <label class="small" style="display:flex;gap:8px;align-items:center;margin:4px 0 10px;font-weight:600"><input type="checkbox" id="unotify" ${remote && remote.notify !== false ? 'checked' : ''} ${isRemote ? '' : 'disabled'}> 📩 לשלוח לי מייל על כל נרשם חדש</label>
   <p class="muted small">"חדש": נרשם ב-7 הימים האחרונים. "פעיל": נכנס ב-30 הימים האחרונים. "לא פעיל": לא נכנס יותר מ-30 יום. "3 חודשים + הסירו את עצמם": המועמדים המומלצים למחיקה.</p></div>
  ${mailSection(users, isRemote)}
  <h2>שימוש באפליקציה</h2>
  <div class="two"><div class="box"><h3 style="margin-top:0">פעולות</h3>${bars(top(A.acts, 20), (k) => esc(ACT_HE[k] || k))}</div><div class="box"><h3 style="margin-top:0">סוגי מכשירים</h3>${bars(top(A.devTypes), esc)}</div></div>
  <h2>🔒 שינוי שם משתמש וסיסמה</h2>
  <form id="pwf" class="box" style="max-width:480px">
   <label class="f" for="pw0">סיסמה נוכחית</label><input id="pw0" class="inp" type="password" autocomplete="current-password" required>
   <label class="f" for="nu">שם משתמש</label><input id="nu" class="inp" autocomplete="username" dir="auto" required value="${esc(c.u)}">
   <label class="f" for="pw1">סיסמה חדשה</label><input id="pw1" class="inp" type="password" autocomplete="new-password" minlength="8" required>
   <label class="f" for="pw2">אימות הסיסמה החדשה</label><input id="pw2" class="inp" type="password" autocomplete="new-password" minlength="8" required>
   <p id="pwerr" role="alert" style="min-height:1.4em;color:var(--bad)"></p>
   <button class="btn" type="submit">שמירה</button>
   <p class="muted small">${CFG.STATS_URL ? 'הפרטים נשמרים בגיליון, ותקפים בכל המכשירים.' : 'במצב מקומי הפרטים החדשים תקפים במכשיר הזה בלבד. אחרי חיבור הגיליון הם יישמרו בגיליון ויהיו תקפים בכל המכשירים.'}</p>
  </form>
  <details class="box"><summary><b>הפעלת הכניסה עם Google</b> ${CFG.GOOGLE_CLIENT_ID ? '(פועלת)' : '(לא פועלת)'}</summary>
   <ol><li>אפשר להשתמש באותו מזהה של "צמחי מרפא": ב-<span dir="ltr">console.cloud.google.com</span> ← APIs &amp; Services ← Credentials, פותחים את ה-OAuth Client ID של האפליקציה.</li>
   <li>תחת <b>Authorized JavaScript origins</b> מוסיפים את הכתובת <code dir="ltr">${esc(location.origin)}</code>, ותחת <b>Authorized redirect URIs</b> את <code dir="ltr">${esc(site)}login.html</code>, ושומרים.</li>
   <li>מעתיקים את ה-Client ID (מסתיים ב-<span dir="ltr">apps.googleusercontent.com</span>) ומכניסים אותו לקובץ <b>src/usage/config.js</b>, בשורה <code dir="ltr">GOOGLE_CLIENT_ID: ''</code>.</li>
   <li>${CFG.LOGIN === 'required' ? 'מרגע זה כל מי שפותח את האפליקציה יצטרך להיכנס עם Google.' : 'מרגע זה מופיעה באפליקציה אפשרות להירשם עם Google. ההרשמה היא מרצון, והאפליקציה נשארת פתוחה לכולם.'} המייל שלך מזוהה כמנהל, והכניסות שלך לא נספרות.</li></ol></details>
  <details class="box"><summary><b>חיבור גיליון Google לסטטיסטיקה משותפת ולרשימת המיילים</b> ${isRemote ? '(מחובר)' : '(לא מחובר)'}</summary>
   <ol><li>צרו גיליון Google חדש (<span dir="ltr">sheets.new</span>), למשל בשם "ComboMatch - סטטיסטיקה".</li>
   <li>בתפריט: הרחבות ← Apps Script. מחקו את הקוד שמופיע, והדביקו את הקוד מהכפתור למטה. שמרו.</li>
   <li>לחצו "פריסה" ← "פריסה חדשה" ← סוג: "אפליקציית אינטרנט". הפעלה בתור: <b>אני</b>. גישה: <b>כל אחד</b>. לחצו "פריסה" ואשרו את ההרשאות.</li>
   <li>העתיקו את כתובת ה-Web App (מסתיימת ב-exec) והכניסו אותה לקובץ <b>src/usage/config.js</b>, בשורה <code dir="ltr">STATS_URL: ''</code>.</li>
   <li>בלחיצה על הכפתור נוצרת סיסמה התחלתית חדשה, והיא כלולה בקוד. שמרו אותה: איתה נכנסים לדף הזה אחרי החיבור (שם המשתמש: admin). אפשר להחליף אותה בטופס שלמעלה.</li><li>בעורך של Apps Script בוחרים את הפונקציה <b>authorize</b> ולוחצים <b>הפעלה</b>, כדי לאשר שליחת מיילים.</li></ol>
   <p class="muted small">המיילים נשמרים רק בגיליון שלכם.</p>
   <button class="btn ghost" id="gscopy">העתקת קוד ה-Apps Script</button><p id="gspass" role="status"></p></details>
  <div class="btns" style="margin-top:16px"><button class="btn ghost" id="sjson">העתקת הנתונים (JSON)</button><button class="btn bad" id="sreset">מחיקת הנתונים המקומיים</button><button class="btn sec" id="sout">יציאה ממצב מנהל</button></div>`;

  const flt = () => { const qv = $('#usq').value.trim().toLowerCase(); let n = 0; $$('#utbl tbody tr[data-em]').forEach((tr) => { const on = (filt === 'all' || (filt === 'd90' ? tr.dataset.d90 === '1' : filt === 'd90x' ? tr.dataset.d90 === '1' && tr.dataset.unsub === '1' : tr.dataset.st === filt)) && (!qv || tr.textContent.toLowerCase().includes(qv)); tr.hidden = !on; const dt = tr.nextElementSibling; if (dt && dt.classList.contains('vrow')) dt.hidden = !on; if (on) n++; }); $('#ucount').textContent = n + ' נרשמים מוצגים'; };
  const WD = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  const closeVis = (row, b) => { row.parentNode.removeChild(row); b.setAttribute('aria-expanded', 'false'); };
  $$('#utbl [data-vis]').forEach((b) => { b.onclick = () => {
    const tr = b.closest('tr'), nx = tr.nextElementSibling;
    if (nx && nx.classList.contains('vrow')) { closeVis(nx, b); return; }
    const u = A.users[b.dataset.vis]; if (!u) return; b.setAttribute('aria-expanded', 'true');
    const L = u.visits || [], how = (v) => [v.g ? 'כניסה עם Google' : '', v.icon ? 'מהאייקון' : '', v.dev].filter(Boolean).join(' · ');
    const row = document.createElement('tr'); row.className = 'vrow';
    row.innerHTML = `<td colspan="7"><div class="vlist"><b>הכניסות של ${esc(u.name || u.email)}</b> <span class="muted small">(${L.length})</span>
      <table><thead><tr><th>#</th><th>תאריך</th><th>יום</th><th>שעה</th><th>פרטים</th></tr></thead><tbody>${L.slice(0, 300).map((v, i) => { const d = new Date(v.t); return `<tr><td>${L.length - i}</td><td>${fmtDot(CV.dayKey(d))}</td><td>${WD[d.getDay()]}</td><td>${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</td><td class="muted">${esc(how(v))}</td></tr>`; }).join('')}</tbody></table>
      ${L.length > 300 ? '<p class="muted small">מוצגות 300 הכניסות האחרונות.</p>' : ''}<button class="linkbtn small" data-close>סגירה</button></div></td>`;
    tr.after(row); row.querySelector('[data-close]').onclick = () => { closeVis(row, b); b.focus(); };
  }; });
  $$('#utbl [data-udel]').forEach((b) => { b.onclick = async () => {
    const em = b.dataset.udel, u = A.users[em];
    if (!isRemote) { toast('מחיקה אפשרית רק כשדף המנהל מחובר לגיליון'); return; }
    if (!confirm('למחוק את ' + em + (u && u.name ? ' (' + u.name + ')' : '') + '?\n\nכל הנתונים שלו יימחקו מהגיליון: כניסות, אישורים ותור המיילים.' + (u && u.mail === false ? '\nהוא הסיר את עצמו מהעדכונים, ולכן נשמרת רק הבקשה שלו לא לקבל מיילים.' : '') + '\nאם ייכנס שוב לאפליקציה, הוא יופיע שוב ברשימה.')) return;
    b.disabled = true;
    const r = await post({ action: 'deluser', user: c.u, pass: c.p, email: em }).catch(() => null);
    if (!r || !r.ok) { b.disabled = false; toast('המחיקה נכשלה. נסו שוב.'); return; }
    toast(em + ' נמחק'); pageStats(true);
  }; });
  const un = $('#unotify'); if (un) un.onchange = async () => {
    un.disabled = true; const on = un.checked;
    const r = await post({ action: 'notify', user: c.u, pass: c.p, on }).catch(() => null);
    un.disabled = false; if (!r || !r.ok) { un.checked = !on; toast('השינוי לא נשמר'); return; }
    remote.notify = on; toast(on ? 'מעכשיו יגיע אליך מייל על כל נרשם חדש' : 'ההודעות על נרשמים חדשים כובו');
  };
  const ST_ORD = { new: 0, act: 1, off: 2 };
  const usortApply = () => {
    const tb = $('#utbl tbody'); $$('#utbl tr.vrow').forEach((r) => r.remove()); $$('#utbl [data-vis]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    const [k, d] = usort, val = (tr) => k === 'em' ? tr.dataset.em : k === 'name' ? (tr.dataset.name || '\uffff') : k === 'st' ? ST_ORD[tr.dataset.st] : +tr.dataset[k];
    const rows = $$('#utbl tbody tr[data-em]').sort((x, y) => { const a = val(x), b = val(y); return (typeof a === 'string' ? a.localeCompare(b, 'he') : a - b) * d || (+y.dataset.first - +x.dataset.first); });
    rows.forEach((r) => tb.appendChild(r));
    $$('#utbl .thsort').forEach((b) => { const on = b.dataset.us === k; b.closest('th').setAttribute('aria-sort', on ? (d > 0 ? 'ascending' : 'descending') : 'none'); b.querySelector('.sar').textContent = on ? (d > 0 ? '▲' : '▼') : '↕'; });
  };
  $$('#utbl .thsort').forEach((b) => { b.onclick = () => { const k = b.dataset.us; usort = usort[0] === k ? [k, -usort[1]] : [k, k === 'em' || k === 'name' || k === 'st' ? 1 : -1]; usortApply(); }; });
  usortApply();
  flt(); $('#usq').oninput = flt; mailWire(c);
  $$('.segs [data-f]').forEach((b) => { b.onclick = () => { filt = b.dataset.f; $$('.segs [data-f]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); flt(); }; });
  const visible = () => users.filter((u) => { const tr = $(`#utbl tr[data-em="${CSS.escape(u.email)}"]`); return tr && !tr.hidden; });
  $('#ucopy').onclick = () => { const l = visible(); if (!l.length) { toast('אין מיילים להעתקה'); return; } copy(l.map((u) => u.email).join(', ')); };
  $('#ucsv').onclick = () => {
    const l = visible(); if (!l.length) { toast('אין נרשמים להורדה'); return; }
    const qq = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const csv = '\ufeff' + [['אימייל', 'שם', 'כניסה ראשונה', 'כניסה אחרונה', 'מספר כניסות', 'מצב'].map(qq).join(','), ...l.map((u) => [u.email, u.name || '', fmtDot(u.firstDay), fmtTime(u.last), u.count, ST_HE[u.st]].map(qq).join(','))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'combomatch-users-' + CV.dayKey() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); toast('הקובץ ירד');
  };
  $('#srefresh').onclick = () => { $('#srefresh').disabled = true; pageStats(true).then(() => toast('הנתונים עודכנו')); };
  const ua = $('#unAdmin'); if (ua) ua.onclick = () => { CV.setAdminDevice(false); toast('הסימון בוטל: הפעילות מהמכשיר תיספר'); pageStats(); };
  const ra = $('#reAdmin'); if (ra) ra.onclick = () => { CV.setAdminDevice(true); toast('המכשיר סומן כמכשיר מנהל'); pageStats(); };
  $('#pwf').onsubmit = async (e) => {
    e.preventDefault(); const p0 = $('#pw0').value, nu = $('#nu').value.trim(), p1 = $('#pw1').value, p2 = $('#pw2').value, er = $('#pwerr'); er.style.color = 'var(--bad)';
    if (!nu) { er.textContent = 'צריך שם משתמש'; return; }
    if (p1.length < 8) { er.textContent = 'הסיסמה החדשה צריכה לכלול לפחות 8 תווים'; return; }
    if (p1 !== p2) { er.textContent = 'אימות הסיסמה אינו תואם'; return; }
    er.textContent = 'שומר...'; const r = await change({ u: sess.get().u, p: p0 }, nu, p1);
    if (r) { er.textContent = r; return; }
    e.target.reset(); $('#nu').value = nu; er.style.color = 'var(--gd)'; er.textContent = '✓ הפרטים עודכנו'; toast('הפרטים עודכנו');
  };
  $('#gscopy').onclick = () => copyScript(!isRemote);
  $('#sjson').onclick = () => copy(JSON.stringify({ remote: isRemote, events }, null, 1));
  $('#sreset').onclick = () => { if (confirm('יימחקו נתוני הסטטיסטיקה השמורים במכשיר הזה.' + (isRemote ? ' הנתונים בגיליון לא יימחקו.' : '') + ' להמשיך?')) { CV.st.del('evlog'); toast('הנתונים המקומיים נמחקו'); pageStats(); } };
  $('#sout').onclick = () => { sess.del(); remote = null; setAdminMode(false); location.href = './'; };
}
async function adminHashes() { return ['062c764a49a58eb18649a09af7bdadeda2c1cd494d2531c8d6bc2e95778cc55f']; }

if (sess.get()) pageStats(); else pageLogin();
