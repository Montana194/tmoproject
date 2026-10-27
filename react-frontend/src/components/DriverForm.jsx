import Form, { Field } from './ui/Form';
import Button from './ui/Button';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createDriver, updateDriver } from '../api/drivers';
import { errorMessage } from '../api/client';

export const emptyDriver = {
  first_name: '',
  last_name: '',
  license_number: '',
  phone: '',
  address: '',
  date_of_birth: '',
};

export function validateDriver(values) {
  const errors = {};
  Object.keys(emptyDriver).forEach(key => {
    if (!values[key]?.trim()) errors[key] = 'This field is required.';
  });
  if (values.phone && !/^(09\d{9}|\+639\d{9})$/.test(values.phone)) {
    errors.phone = 'Use 09XXXXXXXXX or +639XXXXXXXXX.';
  }
  if (values.license_number && !/^[a-zA-Z0-9-]+$/.test(values.license_number)) {
    errors.license_number = 'Use letters, numbers, and hyphens only.';
  }
  if (
    values.date_of_birth &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(values.date_of_birth) ||
      values.date_of_birth >= new Date().toLocaleDateString('en-CA'))
  ) {
    errors.date_of_birth = 'Enter a date before today.';
  }
  return errors;
}

export default function DriverForm({ driver }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(Object.keys(emptyDriver).map(k => [k, driver?.[k] || '']))
  );
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    const clean = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])
    );
    const validation = validateDriver(clean);
    setErrors(validation);
    setError('');
    if (Object.keys(validation).length) return;
    setBusy(true);
    try {
      const response = driver ? await updateDriver(driver.id, clean) : await createDriver(clean);
      navigate(`/drivers/${response.data.data.id}`, {
        state: {
          message: driver
            ? 'Driver information updated successfully.'
            : 'New driver registered successfully.',
        },
      });
    } catch (e) {
      setError(errorMessage(e));
      setErrors(e.response?.data?.errors || {});
    } finally {
      setBusy(false);
    }
  }

  const fields = [
    ['first_name', 'First Name', 'text', 100],
    ['last_name', 'Last Name', 'text', 100],
    ['license_number', "Driver's License Number", 'text', 50],
    ['phone', 'Mobile Contact Number', 'tel', 20],
    ['date_of_birth', 'Date of Birth', 'date'],
  ];

  return (
    <Form className="panel driver-form" onSubmit={submit} noValidate>
      <div className="panel-heading">
        <div>
          <h2>Driver Information & Verification</h2>
          <p className="muted">
            All fields are required. Please ensure details match the driver's official government-issued license.
          </p>
        </div>
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <div className="form-grid">
        {fields.map(([key, label, type, maxLength]) => (
          <Field
            key={key}
            id={key}
            label={label}
            type={type}
            maxLength={maxLength}
            required
            value={values[key]}
            error={errors[key]}
            onChange={e => setValues({ ...values, [key]: e.target.value })}
          />
        ))}
        <Field
          id="address"
          label="Complete Residential Address"
          multiline
          rows="3"
          maxLength={500}
          required
          value={values.address}
          error={errors.address}
          onChange={e => setValues({ ...values, address: e.target.value })}
        />
      </div>
      <div className="form-actions">
        <Link className="button secondary" to={driver ? `/drivers/${driver.id}` : '/drivers'}>
          Cancel
        </Link>
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : driver ? 'Save Changes' : 'Register Driver'}
        </Button>
      </div>
    </Form>
  );
}
