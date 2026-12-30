import { useEffect } from 'react';
import { Link } from 'react-router-dom';

const LIVE_ADMIN = 'https://combo.el-habriut.co.il/admin.html';

/** Old address of the admin screen. The admin page is now its own document (admin.html). */
export default function Admin() {
  const single = import.meta.env.MODE === 'single';
  useEffect(() => { if (!single) location.replace('./admin.html'); }, [single]);
  return (
    <div className="py-20 text-center">
      <a href={single ? LIVE_ADMIN : './admin.html'} className="btn-primary">לדף הניהול</a>
      <p className="mt-4"><Link to="/" className="text-sm text-muted hover:underline">לאפליקציה</Link></p>
    </div>
  );
}
