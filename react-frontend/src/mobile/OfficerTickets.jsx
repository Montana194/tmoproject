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

function generateUUID() {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function OfficerTickets() {
  const [page, setPage] = useState(1), [search, setSearch] = useState('');
  const request = useApi('/api/officer/tickets', { page, search });
  return <><input type="search" aria-label="Search my tickets" maxLength={100} placeholder="Search ticket number or violation" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /><RequestState {...request} />{!request.loading && !request.error && <>{request.data?.data.map(t => <Card key={t.id} className="mobile-driver"><h3>{t.violation}</h3><p className="ticket-number">{t.ticket_number}</p><p>{t.driver?.first_name} {t.driver?.last_name}</p><p>{t.location}</p><p>{new Date(t.issued_at).toLocaleString('en-PH')}</p><p>Fine: ₱{Number(t.fine_amount).toFixed(2)}</p><Badge>{t.status}</Badge><p className="muted">SMS: {t.notification?.status || 'No notice'}</p></Card>)}{request.data?.total === 0 && <p className="empty">No tickets found.</p>}<Pagination data={request.data} onPage={setPage} /></>}</>;
}

export function IssueTicket() {
  const [params] = useSearchParams(), navigate = useNavigate();
  const [driver, setDriver] = useState(null), [loading, setLoading] = useState(!!params.get('driver'));
  const [values, setValues] = useState({ violation: '', location: '', fine_amount: '0', remarks: '' }), [error, setError] = useState(''), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false);
  const requestId = useRef(null), submittedPayload = useRef(null);
  useEffect(() => { let active = true; const id = params.get('driver'); if (!id) return; client.get(`/api/officer/drivers/${id}`).then(r => { if (active) { if (r.data.data.deleted_at) setError('This driver is inactive. Select an active driver.'); else setDriver(r.data.data); } }).catch(e => active && setError(errorMessage(e))).finally(() => active && setLoading(false)); return () => { active = false; }; }, [params]);
  async function submit(e) {
    e.preventDefault(); if (busy) return; setError(''); setErrors({});
    if (!navigator.onLine) { setError('Reconnect to the internet before issuing a ticket. Nothing has been saved.'); return; }
    setBusy(true);
    if (!requestId.current) requestId.current = generateUUID();
    if (!submittedPayload.current) submittedPayload.current = { ...values, driver_id: driver.id, request_id: requestId.current };
    try { const r = await client.post('/api/officer/tickets', submittedPayload.current); navigate('/mobile/confirmation', { replace: true, state: { ticket: r.data.data } }); }
    catch (e) { setError(errorMessage(e)); setErrors(e.response?.data?.errors || {}); if (e.response?.status === 422) { submittedPayload.current = null; requestId.current = null; } }
    finally { setBusy(false); }
  }
  if (loading) return <p role="status">Loading driver…</p>;
  if (!driver) return <>{error && <p role="alert" className="error">{error}</p>}<h2>Select a driver</h2><OfficerDrivers selectDriver={setDriver} /></>;
  const locked = !!submittedPayload.current;
  return <><p className="eyebrow">NEW TICKET · STEP 1 OF 1</p><Card className="mobile-driver"><small>SELECTED DRIVER</small><h3>{driver.first_name} {driver.last_name}</h3><p>{driver.license_number}</p>{!locked && <Button variant="secondary" onClick={() => setDriver(null)}>Change driver</Button>}</Card><Form onSubmit={submit}><fieldset disabled={busy || locked}><Field id="violation" label="Violation type" required maxLength={255} placeholder="Enter the recorded violation" value={values.violation} error={errors.violation} onChange={e => setValues({ ...values, violation: e.target.value })} /><Field id="location" label="Violation location" required maxLength={255} placeholder="Enter road / barangay" value={values.location} error={errors.location} onChange={e => setValues({ ...values, location: e.target.value })} /><Field id="fine" label="Fine amount (PHP)" type="number" required min="0" max="99999999.99" step="0.01" value={values.fine_amount} error={errors.fine_amount} onChange={e => setValues({ ...values, fine_amount: e.target.value })} /><Field id="remarks" label="Officer remarks" multiline rows="3" maxLength={2000} value={values.remarks} error={errors.remarks} onChange={e => setValues({ ...values, remarks: e.target.value })} /></fieldset><p className="info-strip">The issue date and officer are recorded when the ticket is saved.</p>{error && <p className="error" role="alert">{error}{locked && ' Retry to confirm the same ticket without creating a duplicate.'}</p>}<Button type="submit" variant="issue-action" className="full" disabled={busy}>{busy ? 'Saving ticket…' : locked ? 'Retry same ticket →' : 'Issue electronic ticket →'}</Button></Form></>;
}

export function TicketConfirmation() {
  const ticket = useLocation().state?.ticket;
  if (!ticket) return <><p>Open your records to find previously issued tickets.</p><Button to="/mobile/records">View my records</Button></>;
  return <><div className="ticket-success"><span aria-hidden="true">✓</span><h1>Ticket recorded!</h1><p>The ticket is saved in TrafficGuard.</p></div><Card className="mobile-driver"><small>TICKET NUMBER</small><h2 className="ticket-number">{ticket.ticket_number}</h2><dl><dt>Driver</dt><dd>{ticket.driver?.first_name} {ticket.driver?.last_name}</dd><dt>Violation</dt><dd>{ticket.violation}</dd><dt>Issued by</dt><dd>{ticket.officer?.name}</dd></dl></Card><div className="sms-notice"><strong>✉ SMS notification queued</strong><p>Delivery is pending. An SMS provider must be connected.</p></div><Button to="/mobile" className="full">Back to dashboard</Button><Link to="/mobile/records" className="back-link">View ticket records</Link></>;
}
