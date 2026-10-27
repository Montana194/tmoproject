import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import { emptyDriver, validateDriver } from '../components/DriverForm';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import Badge from '../components/ui/Badge';
import Form, { Field } from '../components/ui/Form';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';

export default function OfficerDrivers({ selectDriver }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const request = useApi('/api/officer/drivers', {
    search,
    page,
    status: selectDriver ? 'active' : 'all',
  });

  return (
    <>
      <label htmlFor="mobile-search">Search Drivers by Name or License Number</label>
      <input
        id="mobile-search"
        type="search"
        maxLength={100}
        value={search}
        placeholder="⌕  Search driver name or license..."
        onChange={e => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <RequestState {...request} />
      {!request.loading && !request.error && (
        <>
          <p className="muted result-count">
            {request.data?.total || 0} matching driver record(s)
          </p>
          {request.data?.data.map(driver => (
            <Card key={driver.id} className="mobile-driver">
              <div className="profile-identity">
                <span className="avatar">
                  {driver.first_name[0]}
                  {driver.last_name[0]}
                </span>
                <div>
                  <h3>
                    {driver.first_name} {driver.last_name}
                  </h3>
                  <Badge tone={driver.deleted_at ? 'amber' : 'green'}>
                    {driver.deleted_at ? 'Inactive' : 'Active'}
                  </Badge>
                </div>
              </div>
              <p>License: {driver.license_number}</p>
              <p>Contact: {driver.phone}</p>
              {selectDriver ? (
                <Button onClick={() => selectDriver(driver)}>Select Driver →</Button>
              ) : (
                <Button to={`/mobile/drivers/${driver.id}`} variant="secondary">
                  View Offense History →
                </Button>
              )}
            </Card>
          ))}
          <Pagination data={request.data} onPage={setPage} />
        </>
      )}
      <Button to="/mobile/register" variant="secondary">
        Register New Driver Profile
      </Button>
    </>
  );
}

export function OfficerDriverDetails() {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const request = useApi(`/api/officer/drivers/${id}`);
  const history = useApi(`/api/officer/drivers/${id}/tickets`, { page });
  const driver = request.data?.data;

  return (
    <>
      <Link className="back-link" to="/mobile/drivers">
        ← Back to Driver Search
      </Link>
      <RequestState {...request} />
      {!request.loading && driver && (
        <>
          <Card className="mobile-driver">
            <h2>
              {driver.first_name} {driver.last_name}
            </h2>
            <Badge tone={driver.deleted_at ? 'amber' : 'green'}>
              {driver.deleted_at ? 'Inactive' : 'Active'}
            </Badge>
            <p>License: {driver.license_number}</p>
            <p>Contact: {driver.phone}</p>
            <p>{driver.address}</p>
          </Card>
          <h2>Offense Summary</h2>
          <div className="stats">
            <Counter label="Total Citations" value={driver.tickets_count} />
            <Counter label="Recorded Violations" value={driver.tickets_count} />
          </div>
          <h2>Violation & Citation History</h2>
          <RequestState {...history} />
          {!history.loading && !history.error && (
            <>
              {history.data?.data.map(t => (
                <Card key={t.id} className="mobile-driver">
                  <h3>{t.violation}</h3>
                  <p>{t.ticket_number}</p>
                  <p>{new Date(t.issued_at).toLocaleString('en-PH')}</p>
                  <p>
                    {t.location} · {t.officer?.name || 'Officer'}
                  </p>
                  <Badge>{t.status}</Badge>
                </Card>
              ))}
              {history.data?.total === 0 && <p>No violations on record for this driver.</p>}
              <Pagination data={history.data} onPage={setPage} />
            </>
          )}
          {!driver.deleted_at && (
            <Button to={`/mobile/issue?driver=${driver.id}`} className="full">
              Issue Citation for this Driver →
            </Button>
          )}
        </>
      )}
    </>
  );
}

export function OfficerRegister() {
  const navigate = useNavigate();
  const [values, setValues] = useState({ ...emptyDriver });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const clean = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
    );
    const validation = validateDriver(clean);
    setErrors(validation);
    setError('');
    if (Object.keys(validation).length) return;
    setBusy(true);
    try {
      const r = await client.post('/api/officer/drivers', clean);
      navigate(`/mobile/drivers/${r.data.data.id}`, { replace: true });
    } catch (e) {
      setError(errorMessage(e));
      setErrors(e.response?.data?.errors || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2>Register Driver Profile</h2>
      <p className="muted">Enter driver details verified from their physical license.</p>
      <Form onSubmit={submit} noValidate>
        <fieldset disabled={busy}>
          {[
            ['first_name', 'First Name', 'text'],
            ['last_name', 'Last Name', 'text'],
            ['license_number', "Driver's License Number", 'text'],
            ['phone', 'Mobile Contact Number', 'tel'],
            ['date_of_birth', 'Date of Birth', 'date'],
            ['address', 'Residential Address', 'text'],
          ].map(([key, label, type]) => (
            <Field
              key={key}
              id={`mobile-${key}`}
              label={label}
              type={type}
              required
              maxLength={key === 'address' ? 500 : 100}
              multiline={key === 'address'}
              value={values[key]}
              error={errors[key]}
              onChange={e => setValues({ ...values, [key]: e.target.value })}
            />
          ))}
        </fieldset>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="info-strip">Driver license numbers are checked for uniqueness before saving.</p>
        <Button className="full" type="submit" disabled={busy}>
          {busy ? 'Saving Record…' : 'Save Driver Record →'}
        </Button>
      </Form>
    </>
  );
}
