import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

export default function Navbar() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  return (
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
          placeholder="⌕    Search drivers by name or license..."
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

      <Link
        to="/settings"
        className="account"
        title="View Settings and Account"
        style={{ textDecoration: 'none', color: 'inherit' }}
      >
        <span className="avatar" title={user.name}>
          {user.name.slice(0, 2).toUpperCase()}
        </span>
        <div>
          <strong style={{ fontSize: '12px', display: 'block', color: '#22302f' }}>
            {user.name}
          </strong>
          <small style={{ color: '#8a9695', fontSize: '10px' }}>Settings ⚙</small>
        </div>
      </Link>
    </header>
  );
}
