import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
import { deactivateDriver } from '../api/drivers';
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
  const { id } = useParams();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(location.state?.message || '');
  const request = useApi(`/api/drivers/${id}`);
  const history = useApi(`/api/drivers/${id}/tickets`, { page });
  const notices = useApi('/api/notifications', { driver_id: id });
  const driver = request.data?.data;

  async function deactivate() {
    if (
      !window.confirm(
        'Are you sure you want to deactivate this driver? Their complete violation and citation history will remain preserved for official audit.'
      )
    ) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await deactivateDriver(id);
      request.retry();
      setMessage('Driver profile deactivated. Violation history has been safely archived.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Driver Profile"
        subtitle="Driver Registry / Profile Information"
        action={
          driver &&
          !driver.deleted_at && (
            <div className="actions">
              <Button to={`/drivers/${id}/edit`}>Edit Driver Profile</Button>
              <Button variant="danger" disabled={busy} onClick={deactivate}>
                {busy ? 'Deactivating…' : 'Deactivate Profile'}
              </Button>
            </div>
          )
        }
      />
      <RequestState {...request} />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      {!request.loading && driver && (
        <>
          <div className="profile-grid">
            <div>
              <Card className="details">
                <div className="profile-identity">
                  <span className="avatar">
                    {driver.first_name[0]}
                    {driver.last_name[0]}
                  </span>
                  <div>
                    <h2>
                      {driver.first_name} {driver.last_name}
                    </h2>
                    <Badge tone={driver.deleted_at ? 'amber' : 'green'}>
                      {driver.deleted_at ? 'Inactive / Suspended' : 'Active Profile'}
                    </Badge>
                  </div>
                </div>
                <dl>
                  {[
                    ["Driver's License No.", driver.license_number],
                    ['Mobile Contact', driver.phone],
                    ['Date of Birth', driver.date_of_birth],
                    ['Residential Address', driver.address],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </Card>

              <Card title="SMS Notification Log">
                <RequestState {...notices} />
                {!notices.loading && !notices.error && (
                  <List
                    items={notices.data?.data}
                    empty="No SMS violation notices sent to this driver yet."
                    columns={[
                      {
                        key: 'status',
                        label: 'Status',
                        render: n => <Badge tone="amber">{n.status}</Badge>,
                      },
                      {
                        key: 'ticket',
                        label: 'Citation Ticket No.',
                        render: n => n.ticket.ticket_number,
                      },
                    ]}
                  />
                )}
                {notices.data?.total > 15 && (
                  <Link className="text-link" to="/notifications">
                    View all SMS notifications →
                  </Link>
                )}
              </Card>
            </div>

            <div>
              <div className="stats three">
                <Counter label="Total Citations" value={driver.tickets_count} />
                <Counter label="Recorded Violations" value={driver.tickets_count} />
                <Counter
                  label="Offender Status"
                  value={driver.tickets_count >= 2 ? 'Repeat Offender' : 'Clean / Normal'}
                />
              </div>

              <Card
                title="Offense & Citation History"
                subtitle="Chronological list of traffic violations linked to this driver"
              >
                <RequestState {...history} />
                {!history.loading && !history.error && (
                  <>
                    <List
                      items={history.data?.data}
                      empty="No violations on record for this driver."
                      columns={[
                        {
                          key: 'ticket_number',
                          label: 'Ticket No.',
                          render: t => (
                            <Link to={`/tickets?search=${encodeURIComponent(t.ticket_number)}`}>
                              {t.ticket_number}
                            </Link>
                          ),
                        },
                        { key: 'violation', label: 'Violation Description' },
                        {
                          key: 'status',
                          label: 'Ticket Status',
                          render: t => <Badge>{t.status}</Badge>,
                        },
                      ]}
                    />
                    <Pagination data={history.data} onPage={setPage} />
                  </>
                )}
              </Card>
            </div>
          </div>
          <div className="info-strip">
            Driver Profile • All citations and infractions are recorded under Bongabong Municipal
            Traffic Enforcement regulations.
          </div>
        </>
      )}
    </>
  );
}
