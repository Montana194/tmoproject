import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Navbar() {
  const [search, setSearch] = useState('');
  const inputRef = useRef(null);
  const navigate = useNavigate();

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

  return (
    <header className="topbar">
      <div className="macos-topbar-left">
        <div className="macos-traffic-dots" aria-hidden="true" title="MacBook Pro 14 Workspace">
          <span className="dot-red" />
          <span className="dot-amber" />
          <span className="dot-green" />
        </div>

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
      </div>
    </header>
  );
}
