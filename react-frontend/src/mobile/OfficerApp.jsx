import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import client, { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import Form, { Field } from '../components/ui/Form';
import OfficerHome from './OfficerHome';
import OfficerDrivers, { OfficerDriverDetails } from './OfficerDrivers';
import OfficerScanner from './OfficerScanner';
import OfficerTickets, { IssueTicket, TicketConfirmation } from './OfficerTickets';
import './mobile.css';

const OfficerContext = createContext(null);
export const useOfficer = () => useContext(OfficerContext);

function InstallButton() {
  const [prompt, setPrompt] = useState(null);
  useEffect(() => { const handler = e => { e.preventDefault(); setPrompt(e); }; window.addEventListener('beforeinstallprompt', handler); return () => window.removeEventListener('beforeinstallprompt', handler); }, []);
  return prompt ? <Button variant="secondary" onClick={async () => { await prompt.prompt(); setPrompt(null); }}>Install TrafficGuard</Button> : <p className="muted install-help">To install: open your browser menu and choose Install app or Add to Home Screen.</p>;
}

function OfficerLogin() {
  const { user, setUser } = useOfficer();
  const [values, setValues] = useState({ email: '', password: '' }), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (user) return <Navigate to="/mobile" replace />;
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await client.get('/sanctum/csrf-cookie'); const r = await client.post('/api/officer/login', values); setUser(r.data.data); }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return <div className="officer-app"><header className="officer-header"><div className="officer-brand"><img src="/assets/tmo-seal.png" width="44" height="32" alt="TMO seal" />TrafficGuard <small>TMO OFFICER APP</small></div><h1>Officer sign in</h1><p>Field operations · Bongabong</p></header><main className="officer-content"><h2>Welcome back</h2><p className="muted">Use the account created by your administrator.</p><Form onSubmit={submit}><Field id="officer-email" label="Email" type="email" autoComplete="username" required value={values.email} onChange={e => setValues({ ...values, email: e.target.value })} /><Field id="officer-password" label="Password" type="password" autoComplete="current-password" required value={values.password} onChange={e => setValues({ ...values, password: e.target.value })} />{error && <p role="alert" className="error">{error}</p>}<Button type="submit" className="full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button></Form><InstallButton /><Link className="back-link" to="/login">Administrator portal</Link></main></div>;
}

function OfficerLayout() {
  const { user, setUser } = useOfficer(), location = useLocation();
  const [online, setOnline] = useState(navigator.onLine), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { const update = () => setOnline(navigator.onLine); window.addEventListener('online', update); window.addEventListener('offline', update); return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); }; }, []);
  if (!user) return <Navigate to="/mobile/login" replace />;
  const title = location.pathname.includes('confirmation') ? 'Ticket issued' : location.pathname.includes('scan') ? 'AI License Scanner' : location.pathname.includes('issue') ? 'Issue traffic ticket' : location.pathname.includes('drivers') ? 'Driver records' : location.pathname.includes('records') ? 'My ticket records' : `Hello, ${user.name.split(' ')[0]}`;
  async function logout() { setBusy(true); try { await client.post('/api/officer/logout'); setUser(null); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  return <div className="officer-app"><header className="officer-header"><div className="officer-brand"><img src="/assets/tmo-seal.png" width="44" height="32" alt="TMO seal" />TrafficGuard<small>TMO OFFICER APP</small></div><h1>{title}</h1><p>Field operations · Bongabong</p><div className="officer-session"><span>{online ? '● Connected' : '○ Offline — reconnect to save'}</span><button disabled={busy} onClick={logout}>{busy ? 'Signing out…' : 'Sign out'}</button></div></header><main className="officer-content">{error && <p className="error" role="alert">{error}</p>}<Outlet /><InstallButton /></main><nav className="officer-tabs" aria-label="Officer navigation">{[['/mobile', '⌂', 'Home'], ['/mobile/scan', '📷', 'AI Scan'], ['/mobile/drivers', '◉', 'Drivers'], ['/mobile/issue', '+', 'Ticket'], ['/mobile/records', '▤', 'Records']].map(([to, icon, label]) => <NavLink key={to} to={to} end={to === '/mobile'}><span aria-hidden="true">{icon}</span>{label}</NavLink>)}</nav></div>;
}

export default function OfficerApp() {
  const [user, setUser] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
  useEffect(() => { let active = true; const expired = () => setUser(null); window.addEventListener('session-expired', expired); client.get('/api/officer/user').then(r => active && setUser(r.data.data)).catch(e => { if (active && ![401, 403].includes(e.response?.status)) setError(errorMessage(e)); }).finally(() => active && setLoading(false)); return () => { active = false; window.removeEventListener('session-expired', expired); }; }, []);
  if (loading) return <p className="loading" role="status">Opening officer app…</p>;
  if (error) return <div className="empty"><p role="alert">{error}</p><Button onClick={() => window.location.reload()}>Try again</Button></div>;
  return <OfficerContext.Provider value={{ user, setUser }}><Routes><Route path="login" element={<OfficerLogin />} /><Route element={<OfficerLayout />}><Route index element={<OfficerHome />} /><Route path="scan" element={<OfficerScanner />} /><Route path="drivers" element={<OfficerDrivers />} /><Route path="drivers/:id" element={<OfficerDriverDetails />} /><Route path="issue" element={<IssueTicket />} /><Route path="confirmation" element={<TicketConfirmation />} /><Route path="records" element={<OfficerTickets />} /></Route><Route path="*" element={<Navigate to="/mobile" replace />} /></Routes></OfficerContext.Provider>;
}
