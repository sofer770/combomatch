import { useEffect, useState } from 'react';
import { isAdmin } from './analytics';

/** True only on the owner's device (it holds the admin key). Only the owner may change foods or rules. */
export function useIsAdmin() {
  const [admin, setAdmin] = useState(isAdmin());
  useEffect(() => {
    const on = () => setAdmin(isAdmin());
    window.addEventListener('combomatch-admin', on);
    return () => window.removeEventListener('combomatch-admin', on);
  }, []);
  return admin;
}
