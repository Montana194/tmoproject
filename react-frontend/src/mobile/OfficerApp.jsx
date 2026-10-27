import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import client, { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import Form, { Field } from '../components/ui/Form';
import OfficerHome from './OfficerHome';
import OfficerDrivers, { OfficerDriverDetails, OfficerRegister } from './OfficerDrivers';
import OfficerTickets, { IssueTicket, TicketConfirmation } from './OfficerTickets';
import './mobile.css';

const OfficerContext = createContext(null);
export const useOfficer = () => useContext(OfficerContext);

function InstallButton() {
  const [prompt, setPrompt] = useState(null);
  useEffect(() => {
    const handler = e => {
      e.preventDefault();
      setPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  return prompt ? (
    <Button
      variant="secondary"
      onClick={async () => {
        await prompt.prompt();
        setPrompt(null);
      }}
    >
      Install TrafficGuard App
    </Button>
  ) : (
    <p className="muted install-help">
      To install: tap your browser menu (⋮ or Share) and choose "Install App" or "Add to Home Screen".
    </p>
  );
}

function OfficerLogin() {
  const { user, setUser } = useOfficer();
  const [values, setValues] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/mobile" replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await client.get('/sanctum/csrf-cookie');
      const r = await client.post('/api/officer/login', values);
      setUser(r.data.data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="officer-app">
      <header className="officer-header">
        <div className="officer-brand">
          <img src="/assets/tmo-seal.png" width="33" height="33" alt="TMO seal" />
          TrafficGuard <small>TMO OFFICER APP</small>
        </div>
        <h1>Officer Portal Sign In</h1>
        <p>Field Enforcement Operations · Bongabong</p>
      </header>
      <main className="officer-content">
        <h2>Field Officer Authentication</h2>
        <p className="muted">Please use the official credentials provided by your system administrator.</p>
        <Form onSubmit={submit}>
          <Field
            id="officer-email"
            label="Official Officer Email"
            type="email"
            autoComplete="username"
            placeholder="officer@trafficguard.local"
            required
            value={values.email}
            onChange={e => setValues({ ...values, email: e.target.value })}
          />
          <Field
            id="officer-password"
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••••••"
            required
            value={values.password}
            onChange={e => setValues({ ...values, password: e.target.value })}
          />
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <Button type="submit" className="full" disabled={busy}>
            {busy ? 'Authenticating…' : 'Sign In as Officer →'}
          </Button>
        </Form>
        <InstallButton />
        <Link className="back-link" to="/login">
          ← Switch to Administrator Portal
        </Link>
      </main>
    </div>
  );
}

function OfficerLayout() {
  const { user, setUser } = useOfficer();
  const location = useLocation();
  const [online, setOnline] = useState(navigator.onLine);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  if (!user) return <Navigate to="/mobile/login" replace />;

  const title = location.pathname.includes('confirmation')
    ? 'Citation Issued'
    : location.pathname.includes('register')
    ? 'Register Driver'
    : location.pathname.includes('issue')
    ? 'Issue Citation'
    : location.pathname.includes('drivers')
    ? 'Driver Directory'
    : location.pathname.includes('records')
    ? 'Shift Citation Records'
    : `Officer ${user.name.split(' ')[0]}`;

  async function logout() {
    setBusy(true);
    try {
      await client.post('/api/officer/logout');
      setUser(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="officer-app">
      <header className="officer-header">
        <div className="officer-brand">
          <img src="/assets/tmo-seal.png" width="33" height="33" alt="TMO seal" />
          TrafficGuard
          <small>TMO OFFICER APP</small>
        </div>
        <h1>{title}</h1>
        <p>Field Enforcement Operations · Bongabong</p>
        <div className="officer-session">
          <span>{online ? '● Connected to Server' : '○ Offline — Reconnect to sync'}</span>
          <button disabled={busy} onClick={logout}>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>
      <main className="officer-content">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Outlet />
        <InstallButton />
      </main>
      <nav className="officer-tabs" aria-label="Officer navigation">
        {[
          ['/mobile', '⌂', 'Home'],
          ['/mobile/drivers', '◉', 'Drivers'],
          ['/mobile/issue', '+', 'Issue'],
          ['/mobile/records', '▤', 'Records'],
        ].map(([to, icon, label]) => (
          <NavLink key={to} to={to} end={to === '/mobile'}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function OfficerApp() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const expired = () => setUser(null);
    window.addEventListener('session-expired', expired);
    client
      .get('/api/officer/user')
      .then(r => active && setUser(r.data.data))
      .catch(e => {
        if (active && ![401, 403].includes(e.response?.status)) setError(errorMessage(e));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      window.removeEventListener('session-expired', expired);
    };
  }, []);

  if (loading) return <p className="loading" role="status">Opening TrafficGuard Field App…</p>;
  if (error)
    return (
      <div className="empty">
        <p role="alert">{error}</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );

  return (
    <OfficerContext.Provider value={{ user, setUser }}>
      <Routes>
        <Route path="login" element={<OfficerLogin />} />
        <Route element={<OfficerLayout />}><Route index element={<OfficerHome />} />
          <Route path="drivers" element={<OfficerDrivers />} />
          <Route path="drivers/:id" element={<OfficerDriverDetails />} />
          <Route path="register" element={<OfficerRegister />} />
          <Route path="issue" element={<IssueTicket />} />
          <Route path="confirmation" element={<TicketConfirmation />} />
          <Route path="records" element={<OfficerTickets />} />
        </Route>
        <Route path="*" element={<Navigate to="/mobile" replace />} />
      </Routes>
    </OfficerContext.Provider>
  );
}
