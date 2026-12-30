import { useState } from 'react';
import { CV } from '../usage/track.js';

/** The signed-in Google account: email updates on/off and sign out. Hidden while sign-in is off. */
export function AccountCard() {
  const user = CV.user();
  const [mail, setMail] = useState(CV.st.get<number | null>('mailOk', null) !== 0);
  if (!CV.signInOn() || !user) return null;
  const change = (on: boolean) => {
    setMail(on);
    CV.st.set('mailOk', on ? 1 : 0);
    CV.log('consent', user.email.toLowerCase(), on ? '1' : '0');
  };
  return (
    <section className="card mt-4 p-4 sm:p-5">
      <h2 className="font-semibold">החשבון שלי</h2>
      <p className="mt-1 text-sm text-muted">נכנסת כ-{user.name || user.email} (<span dir="ltr">{user.email}</span>)</p>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={mail} onChange={(e) => change(e.target.checked)} />
        לקבל עדכונים על האפליקציה במייל
      </label>
      <button className="btn-soft mt-3" onClick={() => { CV.logout(); location.replace(CV.gateOn() ? './login.html' : './'); }}>יציאה מהחשבון</button>
    </section>
  );
}
