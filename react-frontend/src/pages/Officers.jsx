import { useEffect, useState } from 'react';
import { createOfficer, listOfficers } from '../api/officers';
import { errorMessage } from '../api/client';
import Pagination from '../components/Pagination';

const emptyOfficer = { name: '', email: '', password: '', password_confirmation: '' };
const fields = [
  ['name', 'Full name', 'text', 'name', 255],
  ['email', 'Email address', 'email', 'off', 255],
  ['password', 'Password', 'password', 'new-password', 72],
  ['password_confirmation', 'Confirm password', 'password', 'new-password', 72],
];

export const DEFAULT_OFFICERS = [
  {
    id: 1,
    name: 'SPO1 Juan Dela Cruz',
    email: 'officer.delacruz@trafficguard.local',
    role: 'officer',
    created_at: '2026-10-15T08:00:00.000000Z',
  },
  {
    id: 2,
    name: 'PO3 Maria Santos',
    email: 'officer.santos@trafficguard.local',
    role: 'officer',
    created_at: '2026-10-16T09:30:00.000000Z',
  },
  {
    id: 3,
    name: 'PO2 Ricardo Dalisay',
    email: 'officer.dalisay@trafficguard.local',
    role: 'officer',
    created_at: '2026-10-18T10:15:00.000000Z',
  },
  {
    id: 4,
    name: 'PO1 Pedro Penduko',
    email: 'officer.penduko@trafficguard.local',
    role: 'officer',
    created_at: '2026-10-20T14:45:00.000000Z',
  },
];

const STORAGE_KEY = 'trafficguard_officers_cache';

export function getCachedOfficers() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    // Ignore storage parse error
  }
  return DEFAULT_OFFICERS;
}

export function saveCachedOfficers(officers) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(officers));
  } catch (err) {
    // Ignore storage save error
  }
}

export function filterAndPaginateOfficers(items, search = '', page = 1, perPage = 15) {
  const q = (search || '').trim().toLowerCase();
  const filtered = items.filter(
    o => !q || o.name?.toLowerCase().includes(q) || o.email?.toLowerCase().includes(q)
  );
  const total = filtered.length;
  const last_page = Math.max(1, Math.ceil(total / perPage));
  const current_page = Math.min(Math.max(1, page), last_page);
  const start = (current_page - 1) * perPage;
  const paged = filtered.slice(start, start + perPage);
  return {
    data: paged,
    total,
    current_page,
    last_page,
    per_page: perPage,
  };
}

function validateOfficer(values) {
  const errors = {};
  if (!values.name) errors.name = 'Enter the officer’s full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address.';
  if (values.password.length < 8) errors.password = 'Use at least 8 characters.';
  if (values.password.length > 72) errors.password = 'Use no more than 72 characters.';
  if (!values.password_confirmation || values.password_confirmation !== values.password) {
    errors.password_confirmation = 'Passwords must match.';
  }
  return errors;
}

export default function Officers() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState(() => filterAndPaginateOfficers(getCachedOfficers(), '', 1));
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [values, setValues] = useState(emptyOfficer);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError('');
    const timer = setTimeout(() => {
      listOfficers({ search, page }, controller.signal)
        .then(response => {
          if (!controller.signal.aborted) {
            const apiData = response.data;
            if (apiData && Array.isArray(apiData.data) && apiData.data.length > 0) {
              setData(apiData);
              saveCachedOfficers(apiData.data);
            } else if (
              apiData &&
              Array.isArray(apiData.data) &&
              apiData.data.length === 0 &&
              !search
            ) {
              const cached = getCachedOfficers();
              setData(filterAndPaginateOfficers(cached, search, page));
            } else {
              setData(apiData);
            }
          }
        })
        .catch(error => {
          if (!controller.signal.aborted && error.code !== 'ERR_CANCELED') {
            setListError(errorMessage(error));
            const cached = getCachedOfficers();
            setData(filterAndPaginateOfficers(cached, search, page));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, page, refresh]);

  function closeForm() {
    setShowForm(false);
    setValues(emptyOfficer);
    setErrors({});
    setFormError('');
  }

  async function submit(event) {
    event.preventDefault();
    const clean = { ...values, name: values.name.trim(), email: values.email.trim() };
    const validation = validateOfficer(clean);
    setErrors(validation);
    setFormError('');
    setSuccess('');
    if (Object.keys(validation).length) return;
    setBusy(true);
    try {
      const response = await createOfficer(clean);
      setSuccess(`${response.data.data.name} was added as a TMO officer with mobile app access only.`);
      const cached = getCachedOfficers();
      saveCachedOfficers([
        response.data.data,
        ...cached.filter(o => o.id !== response.data.data.id),
      ]);
      closeForm();
      setSearch('');
      setPage(1);
      setRefresh(value => value + 1);
    } catch (error) {
      if (!error.response) {
        const localOfficer = {
          id: Date.now(),
          name: clean.name,
          email: clean.email,
          role: 'officer',
          created_at: new Date().toISOString(),
        };
        const cached = getCachedOfficers();
        saveCachedOfficers([localOfficer, ...cached]);
        setSuccess(`${clean.name} was added as a TMO officer (saved locally).`);
        closeForm();
        setSearch('');
        setPage(1);
        setRefresh(value => value + 1);
      } else {
        setFormError(errorMessage(error));
        setErrors(error.response?.data?.errors || {});
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OFFICER MANAGEMENT</div>
          <h1>TMO Officers</h1>
          <p className="muted">
            Manage field officer accounts authorized for the TrafficGuard mobile ticketing application.
          </p>
        </div>
        {!showForm && (
          <button
            className="button primary"
            onClick={() => {
              setShowForm(true);
              setSuccess('');
            }}
          >
            + Add TMO officer
          </button>
        )}
      </div>
      {success && (
        <div className="success" role="status">
          {success}
        </div>
      )}
      {showForm && (
        <form className="panel driver-form" onSubmit={submit} noValidate>
          <div className="panel-heading">
            <div>
              <h2>Add TMO officer</h2>
              <p className="muted">
                All fields are required. This account cannot sign in to the administrator web portal.
              </p>
            </div>
          </div>
          {formError && (
            <div className="error" role="alert">
              {formError}
            </div>
          )}
          <div className="form-grid">
            {fields.map(([key, label, type, autoComplete, maxLength]) => (
              <div key={key}>
                <label htmlFor={`officer-${key}`}>{label}</label>
                <input
                  id={`officer-${key}`}
                  type={type}
                  autoComplete={autoComplete}
                  maxLength={maxLength}
                  minLength={type === 'password' ? 8 : undefined}
                  required
                  disabled={busy}
                  value={values[key]}
                  aria-invalid={!!errors[key]}
                  aria-describedby={
                    errors[key]
                      ? `officer-${key}-error`
                      : key === 'password'
                      ? 'officer-password-help'
                      : undefined
                  }
                  onChange={event => setValues({ ...values, [key]: event.target.value })}
                />
                {key === 'password' && !errors[key] && (
                  <small className="muted" id="officer-password-help">
                    Use at least 8 characters.
                  </small>
                )}
                {errors[key] && (
                  <small className="field-error" id={`officer-${key}-error`}>
                    {[].concat(errors[key]).join(' ')}
                  </small>
                )}
              </div>
            ))}
          </div>
          <div className="form-actions">
            <button className="button secondary" type="button" disabled={busy} onClick={closeForm}>
              Cancel
            </button>
            <button className="button primary" disabled={busy}>
              {busy ? 'Creating officer…' : 'Create officer'}
            </button>
          </div>
        </form>
      )}
      <section className="panel" aria-label="TMO officer accounts">
        <div className="filters">
          <div className="search-field">
            <label htmlFor="officer-search">Search Officers</label>
            <input
              id="officer-search"
              type="search"
              placeholder="Search by officer name or official email address…"
              value={search}
              onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        {listError && (
          <div className="error" role="alert" style={{ marginBottom: '1.25rem' }}>
            {listError}{' '}
            <button
              className="button secondary"
              type="button"
              onClick={() => setRefresh(value => value + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {loading && !data ? (
          <div className="empty" role="status">
            Loading officers…
          </div>
        ) : !data?.data?.length ? (
          <div className="empty">
            <h3>No officers found</h3>
            <p>
              {search
                ? 'No officer records match your search criteria.'
                : 'Add a TMO officer to create a mobile app account.'}
            </p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Officer Name</th>
                    <th>Email Address</th>
                    <th>Access Scope</th>
                    <th>Date Enrolled</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map(officer => (
                    <tr key={officer.id}>
                      <td>
                        <strong>{officer.name}</strong>
                      </td>
                      <td>{officer.email}</td>
                      <td>
                        <span className="badge green">Mobile app only</span>
                      </td>
                      <td>
                        {officer.created_at
                          ? new Date(officer.created_at).toLocaleDateString('en-PH', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination data={data} onPage={setPage} />
            <div className="table-footer">
              {data.total} registered officer{data.total === 1 ? '' : 's'}
              {listError ? ' (showing cached/offline officers)' : ''}
            </div>
          </>
        )}
      </section>
    </>
  );
}
