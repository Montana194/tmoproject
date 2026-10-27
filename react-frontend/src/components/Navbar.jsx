import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import { errorMessage } from '../api/client';

export default function Navbar() {
  const { user, signOut } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  async function logout() {
    setBusy(true);
    try {
      await signOut();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <form
          className="global-search"
          onSubmit={e => {
            e.preventDefault();
            navigate(`/drivers?search=${encodeURIComponent(search)}`);
          }}
        >
          <input
            aria-label="Search driver records"
            placeholder="⌕    Search drivers by name or license number..."
            maxLength={100}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <button type="submit" className="text-button">
            Search
          </button>
        </form>
        <time>
          {new Date().toLocaleDateString('en-PH', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'Asia/Manila',
          })}
        </time>
        <div className="account">
          <span className="avatar" title={`Signed in as ${user.name}`}>
            {user.name.slice(0, 2).toUpperCase()}
          </span>
          <button className="text-button" disabled={busy} onClick={logout}>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
