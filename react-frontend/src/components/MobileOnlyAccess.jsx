import { useState } from 'react';
import { useAuth } from '../context/AuthProvider';
import { errorMessage } from '../api/client';

export default function MobileOnlyAccess() {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await signOut();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="empty">
      <h1>Mobile App Access Only</h1>
      <p>
        Field Officer accounts are authorized exclusively for the TrafficGuard field enforcement
        mobile application. This web portal is restricted to municipal administrators.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary" onClick={logout} disabled={busy}>
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
    </main>
  );
}
