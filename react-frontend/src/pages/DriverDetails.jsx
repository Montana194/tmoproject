import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
import { approveDriver, deactivateDriver } from '../api/drivers';
import { errorMessage } from '../api/client';
import Card from '../components/ui/Card';
import List from '../components/ui/List';
import Badge from '../components/ui/Badge';
import Counter from '../components/ui/Counter';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';

export default function DriverDetails() {
  const { id } = useParams(), location = useLocation();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(location.state?.message || '');
  const request = useApi(`/api/drivers/${id}`);
  const history = useApi(`/api/drivers/${id}/tickets`, { page });
  const notices = useApi('/api/notifications', { driver_id: id });
  const driver = request.data?.data;

  async function confirmAccount() {
    setBusy(true);
    setError('');
    try {
      await approveDriver(id);
      request.retry();
      setMessage('Driver account confirmed and activated.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function deactivate() {
    if (!window.confirm('Deactivate this driver? Their ticket history will be preserved.')) return;
    setBusy(true);
    setError('');
    try {
      await deactivateDriver(id);
      request.retry();
      setMessage('Driver deactivated. Ticket history is preserved.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Driver profile"
        subtitle="Drivers / Profile"
        action={
          driver && !driver.deleted_at && (
            <div className="actions">
              {driver.status === 'pending' && (
                <Button disabled={busy} onClick={confirmAccount}>
                  {busy ? 'Confirming…' : '✓ Confirm driver'}
                </Button>
              )}
              <Button to={`/drivers/${id}/edit`}>Edit driver</Button>
              <Button variant="danger" disabled={busy} onClick={deactivate}>
                {busy ? 'Deactivating…' : 'Deactivate'}
              </Button>
            </div>
          )
        }
      />
      <RequestState {...request} />
      {error && <p role="alert" className="error">{error}</p>}
      {message && <p role="status" className="success">{message}</p>}
      {!request.loading && driver && (
        <>
          {driver.status === 'pending' && !driver.deleted_at && (
            <div
              role="status"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                background: '#fffbeb',
                border: '1px solid #fde68a',
                color: '#92400e',
                padding: '12px 16px',
                borderRadius: '10px',
                marginBottom: '16px',
              }}
            >
              <span>This driver registered online and is waiting for administrator confirmation.</span>
              <Button disabled={busy} onClick={confirmAccount}>
                {busy ? 'Confirming…' : '✓ Confirm driver account'}
              </Button>
            </div>
          )}

          <div className="profile-grid">
            <div>
              <Card className="details">
                <div className="profile-identity">
                  <span className="avatar">{driver.first_name[0]}{driver.last_name[0]}</span>
                  <div>
                    <h2>{driver.first_name} {driver.last_name}</h2>
                    <Badge tone={driver.deleted_at ? 'amber' : driver.status === 'pending' ? 'amber' : 'green'}>
                      {driver.deleted_at ? 'Inactive' : driver.status === 'pending' ? 'Pending confirmation' : 'Active'}
                    </Badge>
                  </div>
                </div>
                <dl>
                  {[
                    ['License number', driver.license_number],
                    ['Contact', driver.phone],
                    ['Date of birth', driver.date_of_birth],
                    ['Address', driver.address],
                  ].map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
              </Card>
              <Card title="SMS notification history">
                <RequestState {...notices} />
                {!notices.loading && !notices.error && (
                  <List
                    items={notices.data?.data}
                    empty="No notices recorded."
                    columns={[
                      { key: 'status', label: 'Status', render: n => <Badge tone="amber">{n.status}</Badge> },
                      { key: 'ticket', label: 'Ticket', render: n => n.ticket.ticket_number },
                    ]}
                  />
                )}
                {notices.data?.total > 15 && <Link className="text-link" to="/notifications">View all notifications →</Link>}
              </Card>
            </div>
            <div>
              <div className="stats three">
                <Counter label="Issued tickets" value={driver.tickets_count} />
                <Counter label="Recorded offenses" value={driver.tickets_count} />
                <Counter label="Repeat indicator" value={driver.tickets_count >= 2 ? 'Review' : 'None'} />
              </div>
              <Card title="Offense history" subtitle="Linked ticket violations for this driver">
                <RequestState {...history} />
                {!history.loading && !history.error && (
                  <>
                    <List
                      items={history.data?.data}
                      empty="No violations recorded."
                      columns={[
                        { key: 'ticket_number', label: 'Ticket no.', render: t => <Link to={`/tickets?search=${encodeURIComponent(t.ticket_number)}`}>{t.ticket_number}</Link> },
                        { key: 'violation', label: 'Violation' },
                        { key: 'status', label: 'Status', render: t => <Badge>{t.status}</Badge> },
                      ]}
                    />
                    <Pagination data={history.data} onPage={setPage} />
                  </>
                )}
              </Card>
            </div>
          </div>
          <div className="info-strip">Driver → Tickets → Recorded violations. Repeat indicators are calculated from recorded histories.</div>
        </>
      )}
    </>
  );
}
