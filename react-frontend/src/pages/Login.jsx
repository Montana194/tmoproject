import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import Form, { Field } from '../components/ui/Form';
import GoogleContinueButton, { getGoogleErrorMessage } from '../components/GoogleContinueButton';

function roleHome(role) {
  if (role === 'cashier') return '/cashier';
  if (role === 'driver' || role === 'officer') return '/driver-portal';
  if (role === 'admin') return '/';
  return '/mobile';
}

export default function Login() {
  const { user, signIn, error: connectionError, loading } = useAuth();
  const [credentials, setCredentials] = useState({ email: '', password: '' }), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const navigate = useNavigate(), location = useLocation();
  const googleError = getGoogleErrorMessage(location.search);
  if (loading) return <p className="loading">Connecting to TrafficGuard…</p>;
  if (user) return <Navigate to={roleHome(user.role)} replace />;
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const signedIn = await signIn(credentials);
      const target = location.state?.from && location.state.from !== '/' ? location.state.from : roleHome(signedIn?.role);
      navigate(target, { replace: true });
    }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return <main className="login-layout"><section className="login-story"><div className="brand"><img src="/assets/tmo-seal.png" width="54" height="40" alt="TMO seal" />TrafficGuard</div><div><div className="eyebrow">BONGABONG · ORIENTAL MINDORO</div><h1>Safer roads.<br />Better records.</h1><p>A connected workspace for driver records, cashier payment processing, license expiry alerts, and traffic offense monitoring.</p><div className="road-art" aria-hidden="true"><div /><div /><div /></div></div><small>Municipal Traffic Management Office</small></section><section className="login-form"><div className="eyebrow">TRAFFICGUARD PORTAL ACCESS</div><h2>Welcome back</h2><p className="muted">Sign in as Administrator, Cashier, or Registered Driver.</p><Form onSubmit={submit}>{(error || connectionError || googleError) && <div className="error" role="alert">{error || connectionError || googleError}</div>}<Field label="Email address" id="email" type="email" autoComplete="username" required value={credentials.email} onChange={e => setCredentials({ ...credentials, email: e.target.value })} /><Field label="Password" id="password" type="password" autoComplete="current-password" required value={credentials.password} onChange={e => setCredentials({ ...credentials, password: e.target.value })} /><Button type="submit" className="full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in →'}</Button></Form><div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '12px 0', color: '#64748b', fontSize: '12px' }}><span style={{ flex: 1, height: '1px', background: '#e2e8f0' }} /><span>or</span><span style={{ flex: 1, height: '1px', background: '#e2e8f0' }} /></div><GoogleContinueButton from="login" /><p className="login-help">New driver? <Link to="/register">Create a driver account →</Link></p></section></main>;
}
