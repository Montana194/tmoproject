import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

export default function Navbar() {
  const [search, setSearch] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="topbar">
      <div className="macos-topbar-left">
        <div className="macos-traffic-dots" aria-hidden="true" title="MacBook Pro 14 Workspace">
          <span className="dot-red" />
          <span className="dot-amber" />
          <span className="dot-green" />
        </div>

        {user?.role === 'admin' ? (
          <form
            className="global-search"
            role="search"
            onSubmit={e => {
              e.preventDefault();
              if (search.trim()) {
                navigate(`/drivers?search=${encodeURIComponent(search.trim())}`);
              }
            }}
          >
            <span className="search-glyph" aria-hidden="true">⌕</span>
            <input
              ref={inputRef}
              aria-label="Search driver records"
              placeholder="Search drivers by name or license…"
              maxLength={100}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <kbd className="macos-kbd-hint" aria-hidden="true">⌘K</kbd>
            <button type="submit" className="text-button">Search</button>
          </form>
        ) : (
          <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ink)' }}>
            {user?.role === 'cashier' ? '₱ Municipal Cashier Terminal' : '🪪 Driver & Motorist Portal'}
          </span>
        )}
      </div>

      <div className="macos-topbar-right">
        <span className="macos-live-pill">
          <span className="macos-live-dot" />
          Bongabong TMO Cloud
        </span>
        <time>
          {new Date().toLocaleDateString('en-PH', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'Asia/Manila',
          })}
        </time>
        <button
          type="button"
          className="button secondary"
          disabled={signingOut}
          onClick={handleSignOut}
          style={{ padding: '7px 14px', minHeight: '36px', fontSize: '12.5px' }}
        >
          {signingOut ? 'Signing out…' : 'Sign Out'}
        </button>
      </div>
    </header>
  );
}
