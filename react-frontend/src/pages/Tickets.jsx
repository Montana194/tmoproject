import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import List from '../components/ui/List';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';
import { downloadFile } from '../api/download';

export default function Tickets({ history = false }) {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusError, setStatusError] = useState('');

  const request = useApi('/api/tickets', {
    search,
    page,
    ...(statusFilter ? { status: statusFilter } : {}),
  });
  const overview = useApi('/api/dashboard');
  const data = overview.data?.data;
  const ticket = selected && request.data?.data.find(t => t.id === selected);

  async function handleStatusChange(targetTicket, nextStatus) {
    if (targetTicket.status === nextStatus) return;
    setUpdatingId(targetTicket.id);
    setStatusMessage('');
    setStatusError('');
    try {
      await client.patch(`/api/tickets/${targetTicket.id}/status`, { status: nextStatus });
      setStatusMessage(`Ticket ${targetTicket.ticket_number} marked as ${nextStatus.toUpperCase()}.`);
      request.retry();
      overview.retry();
    } catch (e) {
      setStatusError(errorMessage(e));
    } finally {
      setUpdatingId(null);
    }
  }

  const columns = [
    {
      key: 'ticket_number',
      label: 'Ticket',
      render: t => (
        <button className="record-link" onClick={() => setSelected(t.id)}>
          {t.ticket_number}
        </button>
      ),
    },
    {
      key: 'driver',
      label: 'Driver',
      render: t => (
        <Link to={`/drivers/${t.driver_id}`}>
          {t.driver?.first_name} {t.driver?.last_name}
        </Link>
      ),
    },
    { key: 'violation', label: 'Violation' },
    {
      key: 'status',
      label: 'Status',
      render: t => {
        const isPaid = t.status === 'paid';
        const busy = updatingId === t.id;
        return (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusChange(t, 'unpaid')}
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: busy ? 'wait' : 'pointer',
                border: !isPaid ? '1.5px solid #d97706' : '1px solid #d1d5db',
                background: !isPaid ? '#fef3c7' : '#ffffff',
                color: !isPaid ? '#92400e' : '#6b7280',
              }}
            >
              Unpaid
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusChange(t, 'paid')}
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: busy ? 'wait' : 'pointer',
                border: isPaid ? '1.5px solid #059669' : '1px solid #d1d5db',
                background: isPaid ? '#d1fae5' : '#ffffff',
                color: isPaid ? '#065f46' : '#6b7280',
              }}
            >
              ✓ Paid
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeading
        title={history ? 'Offense history' : 'Ticket management'}
        subtitle={history ? 'Review recorded violations and linked driver histories.' : 'Review mobile-issued tickets and update payment status.'}
      />

      {data && (
        <div className="stats three">
          <Counter label="All tickets" value={data.total_tickets} />
          <Counter label="Issued this month" value={data.tickets_this_month} />
          <Counter label="Pending SMS" value={data.sms_counts.queued} />
        </div>
      )}

      {statusMessage && <p role="status" className="success">{statusMessage}</p>}
      {statusError && <p role="alert" className="error">{statusError}</p>}

      <div className="ticket-layout">
        <Card title={history ? 'Recorded offenses' : 'Issued traffic tickets'}>
          <div className="filters" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <input
              type="search"
              aria-label="Search tickets"
              maxLength={100}
              placeholder="⌕  Search ticket number, driver or violation"
              value={search}
              style={{ flex: 1, minWidth: '220px' }}
              onChange={e => {
                setParams(e.target.value ? { search: e.target.value } : {});
                setPage(1);
                setSelected(null);
              }}
            />
            <select
              aria-label="Filter by payment status"
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value);
                setPage(1);
                setSelected(null);
              }}
            >
              <option value="">All statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <RequestState {...request} />
          {!request.loading && !request.error && (
            <>
              <List columns={columns} items={request.data?.data} empty="No tickets match your search." />
              <Pagination data={request.data} onPage={setPage} />
            </>
          )}
        </Card>

        <Card title="Ticket details" className="ticket-details">
          {ticket ? (
            <div className="details">
              <h2 className="ticket-number">{ticket.ticket_number}</h2>
              <p className="muted">{new Date(ticket.issued_at).toLocaleString('en-PH')}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '10px 0 14px 0', flexWrap: 'wrap' }}>
                <Badge tone={ticket.status === 'paid' ? 'green' : 'amber'}>
                  {ticket.status === 'paid' ? 'Paid' : 'Unpaid'}
                </Badge>
                <Button
                  variant={ticket.status === 'unpaid' ? 'primary' : 'secondary'}
                  disabled={updatingId === ticket.id}
                  onClick={() => handleStatusChange(ticket, 'unpaid')}
                  style={{ padding: '5px 12px', fontSize: '12px' }}
                >
                  Unpaid
                </Button>
                <Button
                  variant={ticket.status === 'paid' ? 'primary' : 'secondary'}
                  disabled={updatingId === ticket.id}
                  onClick={() => handleStatusChange(ticket, 'paid')}
                  style={{ padding: '5px 12px', fontSize: '12px' }}
                >
                  ✓ Paid
                </Button>
              </div>
              <dl>
                {[
                  ['Driver', `${ticket.driver?.first_name} ${ticket.driver?.last_name}`],
                  ['Offense', ticket.violation],
                  ['Location', ticket.location],
                  ['Issued by', ticket.officer?.name],
                  ['Fine', `₱${Number(ticket.fine_amount).toFixed(2)}`],
                  ['Remarks', ticket.remarks || 'None'],
                  ['Notification', ticket.notification?.status || 'No notice'],
                ].map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              <Button
                variant="secondary"
                className="full"
                onClick={() =>
                  downloadFile(
                    `${ticket.ticket_number}.txt`,
                    [
                      `TrafficGuard — ${ticket.ticket_number}`,
                      `Driver: ${ticket.driver?.first_name} ${ticket.driver?.last_name}`,
                      `Violation: ${ticket.violation}`,
                      `Location: ${ticket.location}`,
                      `Fine: PHP ${ticket.fine_amount}`,
                      `Officer: ${ticket.officer?.name}`,
                      `Issued: ${ticket.issued_at}`,
                      `Status: ${ticket.status}`,
                      `Remarks: ${ticket.remarks || ''}`,
                    ].join('\n')
                  )
                }
              >
                Download ticket details
              </Button>
            </div>
          ) : (
            <p className="empty">Select a ticket to view its details.</p>
          )}
        </Card>
      </div>
    </>
  );
}
