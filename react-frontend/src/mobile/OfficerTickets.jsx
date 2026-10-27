import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import client, { errorMessage } from '../api/client';
import useApi from '../hooks/useApi';
import OfficerDrivers from './OfficerDrivers';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Form, { Field } from '../components/ui/Form';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';

export default function OfficerTickets() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const request = useApi('/api/officer/tickets', { page, search });

  return (
    <>
      <input
        type="search"
        aria-label="Search my tickets"
        maxLength={100}
        placeholder="Search by ticket number or violation type..."
        value={search}
        onChange={e => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <RequestState {...request} />
      {!request.loading && !request.error && (
        <>
          {request.data?.data.map(t => (
            <Card key={t.id} className="mobile-driver">
              <h3>{t.violation}</h3>
              <p className="ticket-number">{t.ticket_number}</p>
              <p>
                {t.driver?.first_name} {t.driver?.last_name}
              </p>
              <p>{t.location}</p>
              <p>{new Date(t.issued_at).toLocaleString('en-PH')}</p>
              <p>Fine: ₱{Number(t.fine_amount).toFixed(2)}</p>
              <Badge>{t.status}</Badge>
              <p className="muted">SMS: {t.notification?.status || 'No notice dispatched'}</p>
            </Card>
          ))}
          {request.data?.total === 0 && (
            <p className="empty">No citation tickets found.</p>
          )}
          <Pagination data={request.data} onPage={setPage} />
        </>
      )}
    </>
  );
}

export function IssueTicket() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [driver, setDriver] = useState(null);
  const [loading, setLoading] = useState(!!params.get('driver'));
  const [values, setValues] = useState({
    violation: '',
    location: '',
    fine_amount: '0',
    remarks: '',
  });
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const requestId = useRef(null);
  const submittedPayload = useRef(null);

  useEffect(() => {
    let active = true;
    const id = params.get('driver');
    if (!id) return;
    client
      .get(`/api/officer/drivers/${id}`)
      .then(r => {
        if (active) {
          if (r.data.data.deleted_at) {
            setError('This driver is inactive or suspended. Please select an active driver.');
          } else {
            setDriver(r.data.data);
          }
        }
      })
      .catch(e => active && setError(errorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [params]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setErrors({});
    if (!navigator.onLine) {
      setError('Internet connection required. Please reconnect before issuing an official citation.');
      return;
    }
    if (!window.crypto?.randomUUID) {
      setError('HTTPS or localhost connection required to issue tickets securely.');
      return;
    }
    setBusy(true);
    if (!requestId.current) requestId.current = crypto.randomUUID();
    if (!submittedPayload.current) {
      submittedPayload.current = {
        ...values,
        driver_id: driver.id,
        request_id: requestId.current,
      };
    }
    try {
      const r = await client.post('/api/officer/tickets', submittedPayload.current);
      navigate('/mobile/confirmation', { replace: true, state: { ticket: r.data.data } });
    } catch (e) {
      setError(errorMessage(e));
      setErrors(e.response?.data?.errors || {});
      if (e.response?.status === 422) {
        submittedPayload.current = null;
        requestId.current = null;
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p role="status">Loading driver details…</p>;
  if (!driver) {
    return (
      <>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <h2>Select Apprehended Driver</h2>
        <OfficerDrivers selectDriver={setDriver} />
      </>
    );
  }

  const locked = !!submittedPayload.current;

  return (
    <>
      <p className="eyebrow">ELECTRONIC CITATION · FIELD ISSUANCE</p>
      <Card className="mobile-driver">
        <small>APPREHENDED DRIVER</small>
        <h3>
          {driver.first_name} {driver.last_name}
        </h3>
        <p>License: {driver.license_number}</p>
        {!locked && (
          <Button variant="secondary" onClick={() => setDriver(null)}>
            Change Driver
          </Button>
        )}
      </Card>
      <Form onSubmit={submit}>
        <fieldset disabled={busy || locked}>
          <Field
            id="violation"
            label="Violation Infraction"
            required
            maxLength={255}
            placeholder="e.g. Disregarding Traffic Sign, No Helmet, Reckless Driving"
            value={values.violation}
            error={errors.violation}
            onChange={e => setValues({ ...values, violation: e.target.value })}
          />
          <Field
            id="location"
            label="Violation Location"
            required
            maxLength={255}
            placeholder="e.g. National Highway Brgy. Poblacion, Bongabong"
            value={values.location}
            error={errors.location}
            onChange={e => setValues({ ...values, location: e.target.value })}
          />
          <Field
            id="fine"
            label="Assessed Fine Amount (PHP)"
            type="number"
            required
            min="0"
            max="99999999.99"
            step="0.01"
            value={values.fine_amount}
            error={errors.fine_amount}
            onChange={e => setValues({ ...values, fine_amount: e.target.value })}
          />
          <Field
            id="remarks"
            label="Officer Remarks & Notes"
            multiline
            rows="3"
            maxLength={2000}
            placeholder="Additional observations, vehicle type, plate number, etc."
            value={values.remarks}
            error={errors.remarks}
            onChange={e => setValues({ ...values, remarks: e.target.value })}
          />
        </fieldset>
        <p className="info-strip">
          Official timestamp and officer credentials are automatically attached upon submission.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
            {locked && ' Retry to confirm this ticket without generating a duplicate.'}
          </p>
        )}
        <Button type="submit" variant="issue-action" className="full" disabled={busy}>
          {busy
            ? 'Recording Citation…'
            : locked
            ? 'Retry Recording Citation →'
            : 'Issue Electronic Citation →'}
        </Button>
      </Form>
    </>
  );
}

export function TicketConfirmation() {
  const ticket = useLocation().state?.ticket;
  if (!ticket) {
    return (
      <>
        <p>Open your shift records to locate previously issued citations.</p>
        <Button to="/mobile/records">View My Shift Records</Button>
      </>
    );
  }

  return (
    <>
      <div className="ticket-success">
        <span aria-hidden="true">✓</span>
        <h1>Citation Recorded Successfully!</h1>
        <p>The violation ticket has been recorded in the TrafficGuard registry.</p>
      </div>
      <Card className="mobile-driver">
        <small>OFFICIAL CITATION NUMBER</small>
        <h2 className="ticket-number">{ticket.ticket_number}</h2>
        <dl>
          <dt>Driver</dt>
          <dd>
            {ticket.driver?.first_name} {ticket.driver?.last_name}
          </dd>
          <dt>Violation</dt>
          <dd>{ticket.violation}</dd>
          <dt>Apprehending Officer</dt>
          <dd>{ticket.officer?.name || 'TMO Officer'}</dd>
        </dl>
      </Card>
      <div className="sms-notice">
        <strong>✉ SMS Citation Notice Queued</strong>
        <p>Notice is queued in the system outbox for automated driver notification.</p>
      </div>
      <Button to="/mobile" className="full">
        Back to Shift Dashboard
      </Button>
      <Link to="/mobile/records" className="back-link">
        View All Shift Records
      </Link>
    </>
  );
}
