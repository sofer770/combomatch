/* דף ההרשמה, כניסה עם Google. אותו דף כמו בעלה סטודיו. */
import '@fontsource/heebo/hebrew-400.css';
import '@fontsource/heebo/hebrew-600.css';
import '@fontsource/heebo/hebrew-800.css';
import '@fontsource/heebo/latin-400.css';
import '@fontsource/heebo/latin-600.css';
import '@fontsource/heebo/latin-800.css';
import './login.css';
import { CV } from '../usage/track.js';

(function () {
  const $ = (s) => document.querySelector(s);
  const next = () => { const n = new URLSearchParams(location.search).get('next') || sessionStorage.getItem('combomatch:next') || ''; return './' + (/^[?#]/.test(n) ? n : ''); };
  const ua = navigator.userAgent;
  const inApp = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|LinkedInApp|TikTok|musical_ly|BytedanceWebview|Snapchat|Pinterest|; wv\)/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const act = $('#act');
  if (!CV.signInOn()) { act.innerHTML = '<p class="cta">הכניסה עם Google עדיין לא הופעלה.</p><a class="btn" href="./">לאפליקציה</a>'; return; }
  if (CV.user()) { location.replace(next()); return; }
  CV.visit();
  if (inApp) {
    const url = location.origin + location.pathname.replace(/login\.html$/, '') + '?src=' + encodeURIComponent(CV.st.get('src') || 'direct');
    act.innerHTML = '<div class="alert"><b>פתחו את הקישור בדפדפן</b><br>הכניסה עם Google לא עובדת בתוך ' + (/Instagram/i.test(ua) ? 'אינסטגרם' : /FBAN|FBAV|FB_IAB|FBIOS/i.test(ua) ? 'פייסבוק' : 'האפליקציה הזו') + '. ' + (isIOS ? 'לחצו על שלוש הנקודות (⋯) ובחרו <b>"פתיחה בדפדפן"</b>.' : 'לחצו על שלוש הנקודות (⋮) ובחרו <b>"פתיחה בדפדפן"</b>.') + '</div>'
      + (/Android/i.test(ua) ? '<a class="btn" href="intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end">פתיחה ב-Chrome</a>' : '')
      + '<button class="btn ghost" id="cp">העתקת הקישור</button>';
    $('#cp').onclick = () => navigator.clipboard.writeText(url).then(() => { $('#cp').textContent = '✓ הועתק'; });
    return;
  }
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  act.innerHTML = '<label class="mok"><input type="checkbox" id="mok"' + (sessionStorage.getItem('combomatch:mok') === '1' ? ' checked' : '') + '><span>אשמח לקבל במייל עדכונים על חידושים ב-ComboMatch. אפשר להסיר בכל עת.<br><b>אנחנו שולחים רק עדכונים על האפליקציה, בלי פרסומות אחרות.</b></span></label>'
    + (CV.gateOn() ? '' : '<p class="muted">ההרשמה היא מרצון. <a href="./">אפשר להמשיך גם בלי להירשם</a></p>') + '<p class="cta">כניסה מהירה עם חשבון Google, בלחיצה אחת:</p><div id="gbtn"></div><p id="err" class="muted" role="alert"></p>'
    + '<p class="muted" style="margin-top:10px">' + (isIOS && standalone ? 'באפליקציה המותקנת באייפון, אם הכפתור לא מגיב:' : 'החלון של Google לא נפתח?') + '</p><button class="btn ghost" id="gred">כניסה בדרך חלופית</button>';
  $('#mok').onchange = (e) => sessionStorage.setItem('combomatch:mok', e.target.checked ? '1' : '0');
  /* כניסה חלופית: מעבר לדף של Google וחזרה לכאן, בלי חלון קופץ (מתאים לאייפון ולאפליקציה מותקנת) */
  $('#gred').onclick = () => {
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem('combomatch:nonce', nonce); sessionStorage.setItem('combomatch:next', new URLSearchParams(location.search).get('next') || '');
    const q = new URLSearchParams({ client_id: CV.CFG.GOOGLE_CLIENT_ID, redirect_uri: location.origin + location.pathname, response_type: 'id_token', scope: 'openid email profile', nonce, prompt: 'select_account' });
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + q;
  };
  function decodeJwt(t) { try { const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(atob(p).split('').map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''))); } catch (e) { return null; } }
  async function onCred(resp) {
    const p = decodeJwt(resp.credential);
    if (!p || p.aud !== CV.CFG.GOOGLE_CLIENT_ID || !p.email) { $('#err').textContent = 'ההתחברות נכשלה. נסו שוב.'; return; }
    CV.st.set('user', { sub: p.sub, name: p.name || '', email: p.email, pic: p.picture || '', at: Date.now() });
    if (await CV.isAdminEmail(p.email)) { if (!CV.isAdminDevice()) CV.setAdminDevice(true); }
    else {
      CV.log('login', p.email.toLowerCase(), p.name || '', String(p.sub || '').slice(-10));
      /* הסכמה לעדכונים במייל: נרשמת רק כשסימנו את התיבה, כך שכניסה ממכשיר נוסף לא מבטלת הסכמה קודמת */
      const mk = $('#mok'), yes = mk ? mk.checked : sessionStorage.getItem('combomatch:mok') === '1';
      CV.st.set('mailOk', yes ? 1 : 0); if (yes) CV.log('consent', p.email.toLowerCase(), '1', 'signup');
      sessionStorage.removeItem('combomatch:mok');
    }
    CV.flush();
    setTimeout(() => location.replace(next()), 150);
  }
  const hp = new URLSearchParams(location.hash.slice(1));
  if (hp.has('id_token') || hp.has('error')) {
    history.replaceState(null, '', location.pathname + location.search);
    const p = hp.get('id_token') ? decodeJwt(hp.get('id_token')) : null, nonce = sessionStorage.getItem('combomatch:nonce');
    sessionStorage.removeItem('combomatch:nonce');
    if (p && nonce && p.nonce === nonce) { onCred({ credential: hp.get('id_token') }); return; }
    $('#err').textContent = hp.get('error') === 'access_denied' ? 'הכניסה בוטלה.' : 'הכניסה החלופית נכשלה. נסו שוב.';
  }
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => {
    try {
      google.accounts.id.initialize({ client_id: CV.CFG.GOOGLE_CLIENT_ID, callback: onCred, auto_select: true, ux_mode: 'popup' });
      const el = $('#gbtn'); google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'pill', locale: 'he', width: Math.min(320, el.clientWidth || 320) });
      google.accounts.id.prompt();
    } catch (e) { $('#err').textContent = 'לא ניתן לטעון את הכניסה של Google.'; }
  };
  s.onerror = () => { $('#gbtn').innerHTML = '<div class="alert">לא ניתן לטעון כרגע את הכניסה של Google. בדקו את החיבור לאינטרנט ו<a href="" onclick="location.reload();return false">נסו שוב</a>.</div>'; };
  document.head.appendChild(s);
})();
