import { useState } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import List from '../components/ui/List';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';

function addWeekdays(dateInput, days = 5) {
  const d = new Date(dateInput || Date.now());
  if (Number.isNaN(d.getTime())) return 'Within 5 working days';
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

function buildDefaultReminderText(n) {
  const t = n.ticket || {};
  const d = t.driver || {};
  const driverName = [d.first_name, d.last_name].filter(Boolean).join(' ') || 'Motorist';
  const fine = `₱${Number(t.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
  const dueDate = addWeekdays(t.issued_at || n.created_at, 5);
  return `BONGABONG TMO REMINDER: Hi ${driverName}, your Traffic Citation Ticket ${t.ticket_number || ''} for [${t.violation || 'Traffic Violation'}] has an amount due of ${fine}. Please pay at the Bongabong Municipal Treasurer's / TMO Office on or before ${dueDate} (within 5 working days) to avoid additional penalties.`;
}

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [sendingId, setSendingId] = useState(null);
  const [sendingAll, setSendingAll] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  // Compose / Preview SMS Modal state
  const [activeNotice, setActiveNotice] = useState(null);
  const [recipientInput, setRecipientInput] = useState('');
  const [messageInput, setMessageInput] = useState('');

  const request = useApi('/api/notifications', { page, status });
  const overview = useApi('/api/dashboard');
  const counts = overview.data?.data?.sms_counts;

  function openComposeModal(n) {
    setActiveNotice(n);
    setRecipientInput(n.recipient || n.ticket?.driver?.phone || '');
    setMessageInput(buildDefaultReminderText(n));
    setActionError('');
  }

  async function handleQuickSend(n, customRecipient = null, customMessage = null) {
    setSendingId(n.id);
    setActionMessage('');
    setActionError('');
    try {
      const payload = {
        recipient: customRecipient || n.recipient || n.ticket?.driver?.phone,
        message: customMessage || buildDefaultReminderText(n),
      };
      const res = await client.post(`/api/notifications/${n.id}/send`, payload);
      setActionMessage(res.data?.message || `SMS payment reminder sent to ${payload.recipient}.`);
      setActiveNotice(null);
      request.retry();
      overview.retry();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setSendingId(null);
    }
  }

  async function handleSendAllQueued() {
    setSendingAll(true);
    setActionMessage('');
    setActionError('');
    try {
      const res = await client.post('/api/notifications/send-all');
      setActionMessage(res.data?.message || 'All queued SMS payment reminders have been sent.');
      request.retry();
      overview.retry();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setSendingAll(false);
    }
  }

  return (
    <>
      <PageHeading
        title="SMS notifications"
        subtitle="Send payment reminders with due dates and total fines to drivers with traffic violations."
        action={
          counts?.queued > 0 && (
            <Button disabled={sendingAll} onClick={handleSendAllQueued}>
              {sendingAll ? 'Sending reminders…' : `✉ Send All Queued (${counts.queued})`}
            </Button>
          )
        }
      />

      {counts && (
        <div className="stats three">
          {['queued', 'sent', 'failed'].map(key => (
            <Counter key={key} label={`Messages ${key}`} value={counts[key]} icon="✉" />
          ))}
        </div>
      )}

      {actionMessage && <p role="status" className="success">{actionMessage}</p>}
      {actionError && <p role="alert" className="error">{actionError}</p>}

      <Card
        title="Violation payment reminders & SMS outbox"
        subtitle="Each reminder includes the driver’s violation, exact fine amount, and 5-working-day deadline at the Bongabong TMO / Treasurer’s Office."
        action={
          <select
            aria-label="Filter notification status"
            value={status}
            onChange={e => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {['queued', 'sent', 'failed'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        }
      >
        <RequestState {...request} />
        {!request.loading && !request.error && (
          <>
            <List
              items={request.data?.data}
              empty="No notification records yet."
              columns={[
                {
                  key: 'ticket',
                  label: 'Ticket no.',
                  render: n => (
                    <Link to={`/tickets?search=${encodeURIComponent(n.ticket?.ticket_number || '')}`}>
                      {n.ticket?.ticket_number || '—'}
                    </Link>
                  ),
                },
                {
                  key: 'recipient',
                  label: 'Driver & Phone',
                  render: n => (
                    <div>
                      <strong>
                        {n.ticket?.driver
                          ? `${n.ticket.driver.first_name} ${n.ticket.driver.last_name}`
                          : 'Motorist'}
                      </strong>
                      <div className="muted" style={{ fontSize: '12px' }}>{n.recipient}</div>
                    </div>
                  ),
                },
                {
                  key: 'fine',
                  label: 'Violation & Amount to Pay',
                  render: n => (
                    <div>
                      <strong style={{ color: '#1b4fd8' }}>
                        ₱{Number(n.ticket?.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                      </strong>
                      <div className="muted" style={{ fontSize: '12px', maxWidth: '240px' }}>
                        {n.ticket?.violation || 'Traffic violation'}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'due_date',
                  label: 'Payment Due (TMO Office)',
                  render: n => (
                    <div>
                      <strong>{addWeekdays(n.ticket?.issued_at || n.created_at, 5)}</strong>
                      <div className="muted" style={{ fontSize: '11.5px' }}>Within 5 working days</div>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  label: 'SMS Status',
                  render: n => (
                    <Badge tone={n.status === 'sent' ? 'green' : 'amber'}>
                      {n.status === 'sent' ? '✓ Sent' : n.status}
                    </Badge>
                  ),
                },
                {
                  key: 'action',
                  label: 'Action',
                  render: n => (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <Button
                        disabled={sendingId === n.id}
                        onClick={() => handleQuickSend(n)}
                        style={{ padding: '6px 12px', fontSize: '12px' }}
                      >
                        {sendingId === n.id
                          ? 'Sending…'
                          : n.status === 'sent'
                          ? '↻ Resend SMS'
                          : '✉ Send SMS'}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => openComposeModal(n)}
                        style={{ padding: '6px 10px', fontSize: '12px' }}
                      >
                        Preview
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
            <Pagination data={request.data} onPage={setPage} />
          </>
        )}
      </Card>

      {activeNotice && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(16, 46, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '520px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
              border: '1px solid #e0e7e4',
            }}
          >
            <h2 style={{ margin: '0 0 6px 0', fontSize: '18px' }}>
              Send SMS Payment Reminder
            </h2>
            <p className="muted" style={{ margin: '0 0 16px 0', fontSize: '13px' }}>
              Ticket <strong>{activeNotice.ticket?.ticket_number}</strong> · Due by{' '}
              <strong>{addWeekdays(activeNotice.ticket?.issued_at || activeNotice.created_at, 5)}</strong> at Bongabong TMO Office
            </p>

            <div style={{ marginBottom: '12px' }}>
              <label htmlFor="sms-recipient" style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                Driver Mobile Number
              </label>
              <input
                id="sms-recipient"
                type="tel"
                value={recipientInput}
                onChange={e => setRecipientInput(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label htmlFor="sms-message" style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                SMS Reminder Content (Amount & Payment Deadline)
              </label>
              <textarea
                id="sms-message"
                rows={5}
                value={messageInput}
                onChange={e => setMessageInput(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px', lineHeight: 1.5 }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <a
                className="button secondary"
                href={`sms:${encodeURIComponent(recipientInput)}?body=${encodeURIComponent(messageInput)}`}
                style={{ fontSize: '12.5px', textDecoration: 'none' }}
              >
                📱 Open in Phone SMS App
              </a>

              <div style={{ display: 'flex', gap: '8px' }}>
                <Button variant="secondary" onClick={() => setActiveNotice(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={sendingId === activeNotice.id}
                  onClick={() => handleQuickSend(activeNotice, recipientInput, messageInput)}
                >
                  {sendingId === activeNotice.id ? 'Sending…' : '✉ Send SMS Reminder'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
