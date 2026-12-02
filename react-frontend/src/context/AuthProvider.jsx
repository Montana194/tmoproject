import { createContext, useContext, useEffect, useState } from 'react';
import * as auth from '../api/auth';
import { errorMessage } from '../api/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const expired = () => setUser(null);
    window.addEventListener('session-expired', expired);
    auth.currentUser().then(r => active && setUser(r.data.data)).catch(e => {
      if (active && e.response?.status !== 401) setError(errorMessage(e));
    }).finally(() => active && setLoading(false));
    return () => { active = false; window.removeEventListener('session-expired', expired); };
  }, []);
  async function signIn(credentials) { const r = await auth.login(credentials); setUser(r.data.data); setError(''); return r.data.data; }
  async function signOut() { await auth.logout(); setUser(null); }
  return <AuthContext.Provider value={{ user, loading, error, signIn, signOut }}>{children}</AuthContext.Provider>;
}
