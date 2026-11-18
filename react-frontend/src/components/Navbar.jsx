import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Navbar() {
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  return (
    <header className="topbar">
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
          aria-label="Search driver records"
          placeholder="Search drivers by name or license..."
          maxLength={100}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <button type="submit" className="text-button">Search</button>
      </form>

      <time>
        {new Date().toLocaleDateString('en-PH', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'Asia/Manila',
        })}
      </time>
    </header>
  );
}
