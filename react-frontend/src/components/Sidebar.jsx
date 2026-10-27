import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

const links = [
  ['/', '▦', 'Dashboard'],
  ['/drivers', '◉', 'Driver Registry'],
  ['/tickets', '▤', 'Violation Tickets'],
  ['/history', '◎', 'Offense History'],
  ['/notifications', '✉', 'SMS Notifications'],
  ['/reports', '▥', 'Reports & Analytics'],
  ['/officers', '♙', 'TMO Officers'],
  ['/settings', '⚙', 'System Settings'],
];

export default function Sidebar() {
  const { user } = useAuth();
  return (
    <aside className="sidebar">
      <NavLink to="/" className="brand">
        <img src="/assets/tmo-seal.png" width="43" height="43" alt="Bongabong TMO seal" />
        <span>
          TrafficGuard
          <small>BONGABONG • TMO</small>
        </span>
      </NavLink>
      <div className="nav-label">MAIN MENU</div>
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
          <small>Municipal Administrator</small>
        </div>
      </div>
    </aside>
  );
}
