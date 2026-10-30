import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import Form, { Field } from '../components/ui/Form';
export default function Login() {
  const { user, signIn, error: connectionError, loading } = useAuth();
  const [credentials, setCredentials] = useState({ email: '', password: '' }), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const navigate = useNavigate(), location = useLocation();
  if (loading) return <p className="loading">Connecting to TrafficGuard…</p>;
  if (user) return <Navigate to={user.role === 'admin' ? '/' : '/mobile'} replace />;
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { await signIn(credentials); navigate(location.state?.from || '/', { replace: true }); }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return <main className="login-layout"><section className="login-story"><div className="brand"><img src="/assets/tmo-seal.png" width="54" height="40" alt="TMO seal" />TrafficGuard</div><div><div className="eyebrow">BONGABONG · ORIENTAL MINDORO</div><h1>Safer roads.<br />Better records.</h1><p>A connected workspace for driver records and traffic offense monitoring.</p><div className="road-art" aria-hidden="true"><div /><div /><div /></div></div><small>Municipal Traffic Management Office</small></section><section className="login-form"><div className="eyebrow">ADMINISTRATOR ACCESS</div><h2>Welcome back</h2><p className="muted">Sign in to the TrafficGuard administrator portal.</p><Form onSubmit={submit}>{(error || connectionError) && <div className="error" role="alert">{error || connectionError}</div>}<Field label="Email address" id="email" type="email" autoComplete="username" required value={credentials.email} onChange={e => setCredentials({ ...credentials, email: e.target.value })} /><Field label="Password" id="password" type="password" autoComplete="current-password" required value={credentials.password} onChange={e => setCredentials({ ...credentials, password: e.target.value })} /><Button type="submit" className="full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in →'}</Button></Form><p className="login-help">TMO officer? <Link to="/mobile/login">Open the officer app →</Link></p></section></main>;
}
