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

function splitViolations(violationStr) {
  if (!violationStr) return [];
  return String(violationStr)
    .split(/\s*\+\s*/)
    .map(s => s.trim())
    .filter(Boolean);
}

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
    {
      key: 'violation',
      label: 'Violations',
      render: t => {
        const list = splitViolations(t.violation);
        if (list.length <= 1) return t.violation;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {list.map((v, idx) => (
              <span key={idx} style={{ fontSize: '12.5px' }}>• {v}</span>
            ))}
          </div>
        );
      },
    },
    {
      key: 'fine_amount',
      label: 'Total Fine',
      render: t => <strong>₱{Number(t.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong>,
    },
    {
      key: 'status',
      label: 'Status',
      render: t => {
        const isPaid = t.status === 'paid';
        const busy = updatingId === t.id;
        return (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusChange(t, 'unpaid')}
              style={{
                padding: '5px 12px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                flexShrink: 0,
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
                padding: '5px 12px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                flexShrink: 0,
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

  const ticketViolations = ticket ? splitViolations(ticket.violation) : [];

  return (
    <>
      <PageHeading
        title={history ? 'Offense history' : 'Ticket management'}
        subtitle={
          history
            ? 'Review recorded violations and linked driver histories.'
            : 'Review mobile-issued Bongabong TMO Traffic Citation Tickets (Annex B & C) and update payment status.'
        }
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

        <Card title="Official Traffic Citation Ticket (Annex C)" className="ticket-details">
          {ticket ? (
            <div className="details">
              <div
                style={{
                  border: '2px solid #111827',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  marginBottom: '14px',
                  background: '#ffffff',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderBottom: '2px solid #111827',
                    background: '#f8fafc',
                  }}
                >
                  <img src="/assets/tmo-seal.png" width="44" height="34" alt="TMO seal" />
                  <div style={{ textAlign: 'center', flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '12px', color: '#111827' }}>MUNICIPALITY OF BONGABONG</div>
                    <div style={{ fontSize: '11px', color: '#374151', fontWeight: 600 }}>Traffic Management Office</div>
                    <div style={{ fontWeight: 900, fontSize: '13px', color: '#111827', marginTop: '2px' }}>TRAFFIC CITATION TICKET</div>
                  </div>
                </div>

                <div style={{ padding: '10px 12px', borderBottom: '1px solid #111827', fontSize: '12.5px' }}>
                  <div><strong>TCT No:</strong> {ticket.ticket_number}</div>
                  <div><strong>Date/Time:</strong> {new Date(ticket.issued_at).toLocaleString('en-PH')}</div>
                  <div><strong>Name:</strong> {ticket.driver?.first_name} {ticket.driver?.last_name}</div>
                  <div><strong>License No:</strong> {ticket.driver?.license_number || '—'}</div>
                  <div><strong>Location:</strong> {ticket.location}</div>
                </div>

                <div style={{ background: '#111827', color: '#ffffff', fontWeight: 800, fontSize: '11px', textAlign: 'center', padding: '4px' }}>
                  VIOLATIONS ({ticketViolations.length})
                </div>

                <div style={{ padding: '10px 12px', borderBottom: '1px solid #111827' }}>
                  {ticketViolations.map((v, i) => (
                    <div key={i} style={{ fontSize: '12.5px', fontWeight: 700, padding: '3px 0', color: '#111827' }}>
                      ☑ {v}
                    </div>
                  ))}
                  {ticket.remarks && (
                    <div style={{ fontSize: '11.5px', color: '#4b5563', marginTop: '8px', lineHeight: 1.45 }}>
                      <strong>Details:</strong> {ticket.remarks}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    background: '#eff6ff',
                    borderBottom: '1px solid #111827',
                  }}
                >
                  <strong style={{ fontSize: '12.5px', color: '#1e3a8a' }}>TOTAL FINE:</strong>
                  <strong style={{ fontSize: '16px', color: '#1b4fd8' }}>
                    ₱{Number(ticket.fine_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </strong>
                </div>

                <div style={{ padding: '10px 12px', fontSize: '11.5px', color: '#374151' }}>
                  <div><strong>Apprehending Enforcer:</strong> {ticket.officer?.name || 'TMO Officer'}</div>
                  <div><strong>SMS Notice:</strong> {ticket.notification?.status || 'No notice'}</div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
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

              <Button
                variant="secondary"
                className="full"
                onClick={() =>
                  downloadFile(
                    `${ticket.ticket_number}.txt`,
                    [
                      `MUNICIPALITY OF BONGABONG — TRAFFIC MANAGEMENT OFFICE`,
                      `OFFICIAL TRAFFIC CITATION TICKET (ANNEX C)`,
                      `=====================================================`,
                      `TCT No: ${ticket.ticket_number}`,
                      `Date/Time: ${ticket.issued_at}`,
                      `Driver: ${ticket.driver?.first_name} ${ticket.driver?.last_name}`,
                      `License No: ${ticket.driver?.license_number || 'N/A'}`,
                      `Location: ${ticket.location}`,
                      `Violations:`,
                      ...ticketViolations.map(v => `  [x] ${v}`),
                      `Total Fine: PHP ${Number(ticket.fine_amount).toFixed(2)}`,
                      `Payment Status: ${ticket.status.toUpperCase()}`,
                      `Apprehending Enforcer: ${ticket.officer?.name}`,
                      `Details/Remarks: ${ticket.remarks || 'None'}`,
                    ].join('\n')
                  )
                }
              >
                Download Official Citation Ticket
              </Button>
            </div>
          ) : (
            <p className="empty">Select a ticket to view its official Annex C citation details.</p>
          )}
        </Card>
      </div>
    </>
  );
}
