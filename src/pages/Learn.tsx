import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageTitle } from '../components/ui';
import { LEARN } from '../data/learn';

// Learning Q&A tab. Read-only for everyone: content lives in src/data/learn.ts and changes only via deploy.
export default function Learn() {
  const [query, setQuery] = useState('');
  const q = query.trim();
  const sections = useMemo(() => {
    if (!q) return LEARN;
    return LEARN.map((s) => ({ ...s, items: s.items.filter((i) => i.q.includes(q) || i.a.includes(q)) }))
      .filter((s) => s.items.length > 0);
  }, [q]);
  const total = sections.reduce((n, s) => n + s.items.length, 0);

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="שאלות ולימוד" subtitle="למה, מה ואיך: הסברים קצרים על שיטת צירופי המזון. לחצו על שאלה כדי לראות את התשובה." />
      <label className="mb-5 block">
        <span className="sr-only">חיפוש שאלה</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="חיפוש, למשל: עמילני, עגבנייה, לימון"
          className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base outline-none focus:border-leaf" />
      </label>
      {total === 0 && <p className="card p-4 text-muted">לא נמצאה שאלה מתאימה. נסו מילה אחרת.</p>}
      {sections.map((s) => (
        <section key={s.title} className="mb-6">
          <h2 className="mb-2 text-lg font-semibold text-leaf-dark">{s.title}</h2>
          <ul className="space-y-2">
            {s.items.map((i) => (
              <li key={i.id}>
                <details className="card group p-0" open={!!q}>
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 font-medium">
                    <span>{i.q}</span>
                    <span aria-hidden className="mt-0.5 text-muted transition group-open:rotate-180">⌄</span>
                  </summary>
                  <p className="border-t border-line/70 px-4 pb-4 pt-3 leading-7 text-ink/90">{i.a}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-2 text-sm text-muted">ההסברים מבוססים על שיטת צירופי המזון ועל כתבי הרברט שלטון, ואינם מהווים ייעוץ רפואי.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/" className="btn-primary">לבדיקת ארוחה</Link>
        <Link to="/tips" className="btn-soft">טיפים</Link>
        <Link to="/rules" className="btn-soft">כללים</Link>
      </div>
    </div>
  );
}
