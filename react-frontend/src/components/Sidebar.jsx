import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

const links = [
  ['/', '▦', 'Dashboard'],
  ['/ml-insights', '✦', 'AI & ML Insights'],
  ['/drivers', '◉', 'Drivers'],
  ['/tickets', '▤', 'Tickets'],
  ['/history', '◎', 'Offense History'],
  ['/notifications', '✉', 'SMS Notifications'],
  ['/reports', '▥', 'Reports'],
  ['/officers', '♙', 'Officers'],
  ['/settings', '⚙', 'Settings'],
];

export default function Sidebar() {
  const { user } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-header-bar">
        <NavLink to="/" className="brand">
          <img src="/assets/tmo-seal.png" width="48" height="36" alt="Bongabong TMO seal" />
          <span>
            TrafficGuard
            <small>BONGABONG • TMO</small>
          </span>
        </NavLink>

        <NavLink to="/settings" className="sidebar-admin-user" title="Administrator Profile & Settings">
          <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
          <div className="sidebar-admin-info">
            <span className="sidebar-admin-name">{user.name}</span>
            <small className="sidebar-admin-role">Administrator</small>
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

      <div className="sidebar-footer">
        <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
        <div>
          {user.name}
          <small>System Administrator</small>
        </div>
      </div>
    </aside>
  );
}
