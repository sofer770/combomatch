import { Link } from 'react-router-dom';
import { PageTitle } from '../components/ui';
import { CV } from '../usage/track.js';

const UPDATED = '30 בדצמבר 2026';
const signIn = !!CV.CFG.GOOGLE_CLIENT_ID;
const sheet = !!CV.CFG.STATS_URL;

export default function Privacy() {
  return (
    <article className="mx-auto max-w-2xl">
      <PageTitle title="מדיניות פרטיות" subtitle={`עודכנה לאחרונה: ${UPDATED}`} />
      <div className="card space-y-4 p-5 leading-7 text-ink/90 sm:p-6">
        {signIn ? (
          <>
            <p>הפרטיות שלכם חשובה לנו. בקצרה: אנחנו שומרים רק את השם וכתובת המייל שאיתם נכנסתם ונתוני שימוש בסיסיים.</p>
        <h2 className="text-lg font-semibold text-leaf-dark">כניסה עם Google</h2>
            <p>
              בכניסה נשמרים השם, כתובת המייל, מזהה חלקי של חשבון Google ומועדי הכניסה, לצורך ניהול המשתמשים ושליחת עדכונים על
              האפליקציה. הם נשמרים בגיליון Google פרטי של בעל האפליקציה. אין לאפליקציה גישה לתיבת הדואר, לקבצים או לאנשי הקשר.
              בכל מייל יש קישור להסרה, ואפשר גם לכבות את העדכונים בהגדרות. למחיקת הפרטים שלכם פנו אלינו בטלפון שבתחתית העמוד.
            </p>
          </>
        ) : (
          <>
            <p>הפרטיות שלכם חשובה לנו. בקצרה: האפליקציה לא אוספת שם, טלפון או מייל.</p>
        <h2 className="text-lg font-semibold text-leaf-dark">אין הרשמה ואין פרטים מזהים</h2>
            <p>אין צורך להירשם, ואיננו מבקשים שם, טלפון, מייל או כל פרט מזהה.</p>
          </>
        )}
        <h2 className="text-lg font-semibold text-leaf-dark">הנתונים שלכם נשארים אצלכם</h2>
        <p>
          הארוחות ששמרתם, היסטוריית הבדיקות, מזונות שהוספתם והגדרות האפליקציה נשמרים רק בזיכרון של המכשיר שלכם, ולא נשלחים
          אלינו או לאף גורם אחר. אפשר למחוק את כולם בכל רגע דרך ההגדרות ("איפוס כל הנתונים").
        </p>
        <h2 className="text-lg font-semibold text-leaf-dark">ספירת שימוש</h2>
        <p>
          כדי לדעת כמה אנשים משתמשים באפליקציה, אנו סופרים כניסות והתקנות באמצעות השירות GoatCounter, בלי עוגיות (cookies) ובלי
          מעקב בין אתרים. לא נשלח מידע על המזונות שבדקתם.
        </p>
        {sheet && (
          <p>
            בנוסף, כל מכשיר מקבל מזהה אקראי, ונרשמים בגיליון של בעל האפליקציה: מועד הפתיחה, סוג המכשיר (טלפון, טאבלט או מחשב),
            האתר שממנו הגעתם וסוג הפעולה (למשל בדיקת צירוף או שמירת ארוחה, בלי פירוט המזונות).
            {signIn && ' הנתונים האלה מקושרים לחשבון שאיתו נכנסתם מאותו מכשיר.'}
          </p>
        )}
        <h2 className="text-lg font-semibold text-leaf-dark">קישורים חיצוניים</h2>
        <p>
          לחיצה על קישור לאתר "המרכז לבריאות טבעית", לוואטסאפ או לחיוג מעבירה אתכם לשירות חיצוני, שחלה עליו מדיניות הפרטיות
          שלו.
        </p>
        <h2 className="text-lg font-semibold text-leaf-dark">יצירת קשר</h2>
        <p>
          לשאלות בנושא פרטיות: יאיר גלעדי, ״המרכז לבריאות טבעית״, טלפון{' '}
          <a href="tel:+972542135831" dir="ltr" className="font-medium text-leaf-dark hover:underline">054-2135831</a>.
        </p>
      </div>
      <Link to="/" className="btn-primary mt-5">חזרה לאפליקציה</Link>
    </article>
  );
}
