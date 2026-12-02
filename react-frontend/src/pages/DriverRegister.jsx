import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { registerDriver } from '../api/drivers';
import { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import Form, { Field } from '../components/ui/Form';
import GoogleContinueButton, { getGoogleErrorMessage } from '../components/GoogleContinueButton';

function validateRegistration(v) {
  const e = {};
  if (!v.first_name) e.first_name = 'First name is required.';
  if (!v.last_name) e.last_name = 'Last name is required.';
  if (v.license_number && !/^[A-Za-z0-9-]+$/.test(v.license_number)) {
    e.license_number = 'Use only letters, numbers, and dashes.';
  }
  if (!/^(09\d{9}|\+639\d{9})$/.test(v.phone)) {
    e.phone = 'Use a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX).';
  }
  if (!v.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) {
    e.email = 'Enter a valid email address.';
  }
  if (!v.password || v.password.length < 8) {
    e.password = 'Password must be at least 8 characters.';
  }
  if (v.password !== v.password_confirmation) {
    e.password_confirmation = 'Passwords do not match.';
  }
  return e;
}

export default function DriverRegister() {
  const location = useLocation();
  const googleError = getGoogleErrorMessage(location.search);
  const [values, setValues] = useState({
    first_name: '',
    last_name: '',
    license_number: '',
    phone: '',
    email: '',
    password: '',
    password_confirmation: '',
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const clean = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
    const validation = validateRegistration(clean);
    setErrors(validation);
    setError('');
    if (Object.keys(validation).length) return;

    const payload = { ...clean };
    if (!payload.license_number) delete payload.license_number;

    setBusy(true);
    try {
      await registerDriver(payload);
      setSubmitted(true);
    } catch (err) {
      setError(errorMessage(err));
      setErrors(err.response?.data?.errors || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-story">
        <div className="brand">
          <img src="/assets/tmo-seal.png" width="54" height="40" alt="TMO seal" />
          TrafficGuard
        </div>
        <div>
          <div className="eyebrow">BONGABONG · ORIENTAL MINDORO</div>
          <h1>Safer roads.<br />Better records.</h1>
          <p>Register your driver profile with the Municipal Traffic Management Office for faster roadside verification.</p>
          <div className="road-art" aria-hidden="true"><div /><div /><div /></div>
        </div>
        <small>Municipal Traffic Management Office</small>
      </section>

      <section className="login-form" style={{ overflowY: 'auto', maxHeight: '100vh' }}>
        <div className="eyebrow">DRIVER REGISTRATION</div>
        {submitted ? (
          <div>
            <h2>Account Created</h2>
            <div
              role="status"
              style={{
                background: '#eefbf3',
                border: '1px solid #a7f3d0',
                color: '#065f46',
                padding: '16px',
                borderRadius: '10px',
                marginBottom: '20px',
                lineHeight: '1.5',
              }}
            >
              <strong>✓ Registration submitted successfully!</strong>
              <p style={{ margin: '8px 0 0 0', fontSize: '14px' }}>
                Your driver account is now <strong>pending confirmation</strong>. Please wait for the TrafficGuard administrator to review and confirm your profile.
              </p>
            </div>
            <Link className="button full" to="/login" style={{ display: 'block', textAlign: 'center' }}>
              ← Back to landing page
            </Link>
          </div>
        ) : (
          <>
            <h2>Create driver account</h2>
            <p className="muted">Fill out your basic details below or continue with Google.</p>

            {(error || googleError) && <div className="error" role="alert">{error || googleError}</div>}

            <Form onSubmit={submit} noValidate>
              <Field
                label="First name"
                id="reg-first_name"
                type="text"
                maxLength={100}
                required
                value={values.first_name}
                error={errors.first_name}
                onChange={e => setValues({ ...values, first_name: e.target.value })}
              />
              <Field
                label="Last name"
                id="reg-last_name"
                type="text"
                maxLength={100}
                required
                value={values.last_name}
                error={errors.last_name}
                onChange={e => setValues({ ...values, last_name: e.target.value })}
              />
              <Field
                label="License number (optional)"
                id="reg-license_number"
                type="text"
                maxLength={50}
                value={values.license_number}
                error={errors.license_number}
                onChange={e => setValues({ ...values, license_number: e.target.value })}
              />
              <Field
                label="Contact number (e.g. 09171234567)"
                id="reg-phone"
                type="tel"
                maxLength={20}
                required
                value={values.phone}
                error={errors.phone}
                onChange={e => setValues({ ...values, phone: e.target.value })}
              />
              <Field
                label="Email address (for portal login)"
                id="reg-email"
                type="email"
                maxLength={255}
                required
                value={values.email}
                error={errors.email}
                onChange={e => setValues({ ...values, email: e.target.value })}
              />
              <Field
                label="Password (min. 8 characters)"
                id="reg-password"
                type="password"
                maxLength={72}
                required
                value={values.password}
                error={errors.password}
                onChange={e => setValues({ ...values, password: e.target.value })}
              />
              <Field
                label="Confirm password"
                id="reg-password_confirmation"
                type="password"
                maxLength={72}
                required
                value={values.password_confirmation}
                error={errors.password_confirmation}
                onChange={e => setValues({ ...values, password_confirmation: e.target.value })}
              />
              <Button type="submit" className="full" disabled={busy}>
                {busy ? 'Creating account…' : 'Create driver account →'}
              </Button>
            </Form>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                margin: '14px 0',
                color: '#64748b',
                fontSize: '12px',
              }}
            >
              <span style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
              <span>or</span>
              <span style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
            </div>

            <GoogleContinueButton from="register" />

            <p className="login-help">
              <Link to="/login">← Back to sign in</Link>
            </p>
          </>
        )}
      </section>
    </main>
  );
}
