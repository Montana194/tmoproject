import { useState } from 'react';
import { Link } from 'react-router-dom';
import { registerDriver } from '../api/drivers';
import { errorMessage } from '../api/client';
import { emptyDriver, validateDriver } from '../components/DriverForm';
import Button from '../components/ui/Button';
import Form, { Field } from '../components/ui/Form';

export default function DriverRegister() {
  const [values, setValues] = useState({
    ...emptyDriver,
    license_expiry_date: '',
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
    const validation = validateDriver(clean);
    setErrors(validation);
    setError('');
    if (Object.keys(validation).length) return;

    setBusy(true);
    try {
      await registerDriver(clean);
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
            <p className="muted">Fill out your license details below. An administrator will confirm your registration.</p>
            <Form onSubmit={submit} noValidate>
              {error && <div className="error" role="alert">{error}</div>}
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
                label="License number"
                id="reg-license_number"
                type="text"
                maxLength={50}
                required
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
                label="Date of birth"
                id="reg-date_of_birth"
                type="date"
                required
                value={values.date_of_birth}
                error={errors.date_of_birth}
                onChange={e => setValues({ ...values, date_of_birth: e.target.value })}
              />
              <Field
                label="License expiration date (for 1-month & 1-week alerts)"
                id="reg-license_expiry_date"
                type="date"
                value={values.license_expiry_date}
                error={errors.license_expiry_date}
                onChange={e => setValues({ ...values, license_expiry_date: e.target.value })}
              />
              <Field
                label="Complete address"
                id="reg-address"
                multiline
                rows="2"
                maxLength={500}
                required
                value={values.address}
                error={errors.address}
                onChange={e => setValues({ ...values, address: e.target.value })}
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
            <p className="login-help">
              <Link to="/login">← Back to sign in</Link>
            </p>
          </>
        )}
      </section>
    </main>
  );
}
