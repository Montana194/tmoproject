import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

const adminLinks = [
  ['/', '▦', 'Dashboard'],
  ['/ml-insights', '✦', 'AI & ML Insights'],
  ['/drivers', '◉', 'Drivers'],
  ['/tickets', '▤', 'Tickets'],
  ['/history', '◎', 'Offense History'],
  ['/notifications', '✉', 'SMS Notifications'],
  ['/reports', '▥', 'Reports'],
  ['/officers', '♙', 'Staff & Officers'],
  ['/settings', '⚙', 'Settings'],
];

const cashierLinks = [
  ['/cashier', '₱', 'Payment Terminal'],
];

const driverLinks = [
  ['/driver-portal', '🪪', 'My Violations & Reminders'],
];

export default function Sidebar() {
  const { user, signOut } = useAuth();
  const links =
    user.role === 'cashier'
      ? cashierLinks
      : user.role === 'driver'
      ? driverLinks
      : adminLinks;

  const roleLabel =
    user.role === 'cashier'
      ? 'Municipal Cashier'
      : user.role === 'driver'
      ? 'Registered Driver'
      : 'Administrator';

  const homePath =
    user.role === 'cashier'
      ? '/cashier'
      : user.role === 'driver'
      ? '/driver-portal'
      : '/';

  return (
    <aside className="sidebar">
      <div className="sidebar-header-bar">
        <NavLink to={homePath} className="brand">
          <img src="/assets/tmo-seal.png" width="48" height="36" alt="Bongabong TMO seal" />
          <span>
            TrafficGuard
            <small>BONGABONG • TMO</small>
          </span>
        </NavLink>

        <NavLink to={homePath} className="sidebar-admin-user" title={`${user.name} (${roleLabel})`}>
          <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
          <div className="sidebar-admin-info">
            <span className="sidebar-admin-name">{user.name}</span>
            <small className="sidebar-admin-role">{roleLabel}</small>
          </div>
        </NavLink>
      </div>

      <div className="nav-label">WORKSPACE</div>
      <nav aria-label="Main navigation">
        {links.map(([to, icon, label]) => (
          <NavLink to={to} key={to} end={to === '/'}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', minWidth: 0 }}>
          <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</div>
            <small>{roleLabel}</small>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          title="Sign out"
          style={{
            background: 'rgba(255,255,255,0.12)',
            border: '1px solid rgba(255,255,255,0.18)',
            color: '#fff',
            borderRadius: '8px',
            padding: '6px 10px',
            fontSize: '11.5px',
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
}
