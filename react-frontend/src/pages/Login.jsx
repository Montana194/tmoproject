import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import Form, { Field } from '../components/ui/Form';

export default function Login() {
  const { user, signIn, error: connectionError, loading } = useAuth();
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (loading) return <p className="loading">Connecting to TrafficGuard Portal…</p>;
  if (user) return <Navigate to={user.role === 'admin' ? '/' : '/mobile'} replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signIn(credentials);
      navigate(location.state?.from || '/', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-story">
        <div className="brand">
          <img src="/assets/tmo-seal.png" width="43" height="43" alt="TMO seal" />
          TrafficGuard
        </div>
        <div>
          <div className="eyebrow">MUNICIPALITY OF BONGABONG • ORIENTAL MINDORO</div>
          <h1>
            Safer roads.
            <br />
            Reliable records.
          </h1>
          <p>
            An integrated management platform for driver registries, violation tracking, and field
            enforcement operations.
          </p>
          <div className="road-art" aria-hidden="true">
            <div />
            <div />
            <div />
          </div>
        </div>
        <small>Municipal Traffic Management Office (TMO)</small>
      </section>

      <section className="login-form">
        <div className="eyebrow">ADMINISTRATIVE PORTAL</div>
        <h2>Sign in to your account</h2>
        <p className="muted">Access the municipal traffic management dashboard.</p>
        <Form onSubmit={submit}>
          {(error || connectionError) && (
            <div className="error" role="alert">
              {error || connectionError}
            </div>
          )}
          <Field
            label="Official Email Address"
            id="email"
            type="email"
            autoComplete="username"
            placeholder="admin@trafficguard.local"
            required
            value={credentials.email}
            onChange={e => setCredentials({ ...credentials, email: e.target.value })}
          />
          <Field
            label="Account Password"
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••••••"
            required
            value={credentials.password}
            onChange={e => setCredentials({ ...credentials, password: e.target.value })}
          />
          <Button type="submit" className="full" disabled={busy}>
            {busy ? 'Authenticating…' : 'Sign in to Dashboard →'}
          </Button>
        </Form>
        <p className="login-help">
          TMO Field Officer?{' '}
          <Link to="/mobile/login">Switch to Field Officer App →</Link>
        </p>
      </section>
    </main>
  );
}
