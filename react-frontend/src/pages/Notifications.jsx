import { useState, useEffect } from 'react';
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
  const fine = `PHP ${Number(t.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
  const dueDate = addWeekdays(t.issued_at || n.created_at, 5);
  return `BONGABONG TMO REMINDER: Hi ${driverName}, your Traffic Citation Ticket ${t.ticket_number || ''} for [${t.violation || 'Traffic Violation'}] has an amount due of ${fine}. Please pay at the Bongabong Municipal Treasurer's / TMO Office on or before ${dueDate} (within 5 working days) to avoid additional penalties.`;
}

const PROVIDER_LABELS = {
  tmda_sim_gateway: 'TrafficGuard Built-in Android SIM Gateway (Auto-Configured)',
  textbee: 'TextBee (Free Android SIM Gateway)',
  semaphore: 'Semaphore PH',
  philsms: 'PhilSMS',
  iprog: 'IPROG SMS PH',
  custom: 'Custom HTTP SMS Gateway',
  none: 'TrafficGuard Built-in Android SIM Gateway',
};

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [sendingId, setSendingId] = useState(null);
  const [sendingAll, setSendingAll] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  // Compose / Real SMS Dispatch Modal state
  const [activeNotice, setActiveNotice] = useState(null);
  const [recipientInput, setRecipientInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [modalNoticeWarn, setModalNoticeWarn] = useState('');

  // SMS Gateway Configuration Modal state
  const [showGatewayModal, setShowGatewayModal] = useState(false);
  const [gwProvider, setGwProvider] = useState('textbee');
  const [gwApiKey, setGwApiKey] = useState('');
  const [gwDeviceId, setGwDeviceId] = useState('');
  const [gwSenderName, setGwSenderName] = useState('');
  const [gwCustomUrl, setGwCustomUrl] = useState('');
  const [gwAutoSend, setGwAutoSend] = useState(true);
  const [gwSaving, setGwSaving] = useState(false);
  const [gwTestPhone, setGwTestPhone] = useState('');
  const [gwTesting, setGwTesting] = useState(false);
  const [gwFeedback, setGwFeedback] = useState('');
  const [gwError, setGwError] = useState('');

  const request = useApi('/api/notifications', { page, status });
  const overview = useApi('/api/dashboard');
  const counts = overview.data?.data?.sms_counts;
  const smsGateway = request.data?.sms_gateway;

  useEffect(() => {
    if (smsGateway) {
      setGwProvider(smsGateway.provider && smsGateway.provider !== 'none' ? smsGateway.provider : 'textbee');
      setGwDeviceId(smsGateway.device_id || '');
      setGwSenderName(smsGateway.sender_name || '');
      setGwCustomUrl(smsGateway.custom_url || '');
      setGwAutoSend(smsGateway.auto_send_on_ticket ?? true);
    }
  }, [smsGateway]);

  function openComposeModal(n, warningText = '') {
    setActiveNotice(n);
    setRecipientInput(n.ticket?.driver?.phone || n.recipient || '');
    setMessageInput(buildDefaultReminderText(n));
    setModalNoticeWarn(warningText);
    setActionError('');
  }

  async function handleQuickSend(n, customRecipient = null, customMessage = null, viaDeviceSim = false) {
    setSendingId(n.id);
    setActionMessage('');
    setActionError('');
    try {
      const payload = {
        recipient: customRecipient || n.ticket?.driver?.phone || n.recipient,
        message: customMessage || buildDefaultReminderText(n),
        via_device_sim: viaDeviceSim,
      };
      const res = await client.post(`/api/notifications/${n.id}/send`, payload);

      if (res.data?.delivered_via_gateway) {
        setActionMessage(res.data?.message || `Real SMS payment reminder sent to ${payload.recipient}.`);
        setActiveNotice(null);
        setModalNoticeWarn('');
        request.retry();
        overview.retry();
      } else {
        // Gateway not configured yet or returned an error -> open the Real SMS Dispatch Modal
        openComposeModal(
          n,
          res.data?.error ||
            'Automatic SMS Gateway is not connected yet. You can send this SMS immediately using your Phone SIM below (via QR Code or Phone SMS App) or connect your Free TextBee / Semaphore / PhilSMS gateway.'
        );
        if (customRecipient) setRecipientInput(customRecipient);
        if (customMessage) setMessageInput(customMessage);
      }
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
      if (res.data?.delivered_via_gateway) {
        setActionMessage(res.data?.message || 'All queued SMS payment reminders have been sent.');
        request.retry();
        overview.retry();
      } else {
        setActionError(res.data?.error || 'Please connect an SMS Gateway first to bulk-send all queued messages.');
        setShowGatewayModal(true);
      }
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setSendingAll(false);
    }
  }

  async function handleSaveGateway(e) {
    if (e) e.preventDefault();
    setGwSaving(true);
    setGwFeedback('');
    setGwError('');
    try {
      const payload = {
        provider: gwProvider,
        device_id: gwDeviceId,
        sender_name: gwSenderName,
        custom_url: gwCustomUrl,
        auto_send_on_ticket: gwAutoSend,
      };
      if (gwApiKey.trim() !== '') {
        payload.api_key = gwApiKey.trim();
      }
      const res = await client.post('/api/sms-settings', payload);
      setGwFeedback(res.data?.message || 'SMS Gateway settings saved!');
      setGwApiKey('');
      request.retry();
    } catch (err) {
      setGwError(errorMessage(err));
    } finally {
      setGwSaving(false);
    }
  }

  async function handleTestGateway() {
    if (!gwTestPhone.trim()) {
      setGwError('Enter a Philippine mobile number (e.g. 09171234567) to receive the test SMS.');
      return;
    }
    setGwTesting(true);
    setGwFeedback('');
    setGwError('');
    try {
      // Save current inputs first so the test uses them
      const savePayload = {
        provider: gwProvider,
        device_id: gwDeviceId,
        sender_name: gwSenderName,
        custom_url: gwCustomUrl,
        auto_send_on_ticket: gwAutoSend,
      };
      if (gwApiKey.trim() !== '') {
        savePayload.api_key = gwApiKey.trim();
      }
      await client.post('/api/sms-settings', savePayload);

      const res = await client.post('/api/sms-settings/test', {
        recipient: gwTestPhone.trim(),
      });
      setGwFeedback(res.data?.message || 'Test SMS sent! Check your phone.');
      setGwApiKey('');
      request.retry();
    } catch (err) {
      setGwError(err.response?.data?.message || errorMessage(err));
    } finally {
      setGwTesting(false);
    }
  }

  const qrSmsPayload = `SMSTO:${recipientInput}:${messageInput}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=175x175&margin=8&data=${encodeURIComponent(qrSmsPayload)}`;

  return (
    <>
      <PageHeading
        title="SMS notifications"
        subtitle="Send real SMS payment reminders with due dates and total fines to the driver’s registered phone number."
        action={
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => setShowGatewayModal(true)}>
              ⚙ {smsGateway?.is_configured ? `SMS Gateway (${PROVIDER_LABELS[smsGateway.provider] || smsGateway.provider})` : 'Connect Real SMS Gateway'}
            </Button>
            {counts?.queued > 0 && (
              <Button disabled={sendingAll} onClick={handleSendAllQueued}>
                {sendingAll ? 'Sending reminders…' : `✉ Send All Queued (${counts.queued})`}
              </Button>
            )}
          </div>
        }
      />

      {/* Gateway Live Connection Banner */}
      <div
        style={{
          marginBottom: '18px',
          padding: '13px 16px',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          background: smsGateway?.is_configured ? '#ecfdf5' : '#eff6ff',
          border: `1px solid ${smsGateway?.is_configured ? '#a7f3d0' : '#bfdbfe'}`,
          color: smsGateway?.is_configured ? '#065f46' : '#1e3a8a',
          fontSize: '13.5px',
        }}
      >
        <div>
          {smsGateway?.is_configured ? (
            <>
              <strong>✓ Live SMS Gateway Active ({PROVIDER_LABELS[smsGateway.provider] || smsGateway.provider}):</strong>{' '}
              Clicking <strong>✉ Send SMS</strong> automatically transmits a real text message to the driver’s registered mobile number.
            </>
          ) : (
            <>
              <strong>📲 Real SMS Delivery Ready:</strong> Click <strong>✉ Send SMS</strong> to send directly via your{' '}
              <strong>Phone SIM (QR / SMS App)</strong>, or connect a <strong>Free Android SIM Gateway (TextBee) / Semaphore / PhilSMS</strong> for 1-click automatic background sending.
            </>
          )}
        </div>
        <Button
          variant="secondary"
          onClick={() => setShowGatewayModal(true)}
          style={{ padding: '6px 12px', fontSize: '12px' }}
        >
          {smsGateway?.is_configured ? '⚙ Change / Test Gateway' : '⚙ Setup Automatic SMS Gateway'}
        </Button>
      </div>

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
        subtitle="Each reminder is sent to the driver’s registered phone number with their violation(s), exact fine amount, and 5-working-day deadline at the Bongabong TMO Office."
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
                  label: 'Driver & Registered Phone',
                  render: n => {
                    const phone = n.ticket?.driver?.phone || n.recipient || '—';
                    return (
                      <div>
                        <strong>
                          {n.ticket?.driver
                            ? `${n.ticket.driver.first_name} ${n.ticket.driver.last_name}`
                            : 'Motorist'}
                        </strong>
                        <div style={{ fontSize: '12.5px', color: '#1b4fd8', fontWeight: 600 }}>
                          📱 {phone}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  key: 'fine',
                  label: 'Violation & Amount to Pay',
                  render: n => {
                    const violations = String(n.ticket?.violation || 'Traffic violation')
                      .split(/\s*\+\s*/)
                      .map(v => v.trim())
                      .filter(Boolean);
                    return (
                      <div style={{ minWidth: '210px', maxWidth: '300px', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                        <strong style={{ color: '#1b4fd8', display: 'block', marginBottom: '4px' }}>
                          ₱{Number(n.ticket?.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                        </strong>
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: '16px',
                            fontSize: '12px',
                            lineHeight: 1.45,
                            color: '#475569',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '3px',
                          }}
                        >
                          {violations.map((v, idx) => (
                            <li key={idx} style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>
                              {v}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  },
                },
                {
                  key: 'due_date',
                  label: 'Payment Due (TMO Office)',
                  render: n => (
                    <div style={{ whiteSpace: 'nowrap' }}>
                      <strong>{addWeekdays(n.ticket?.issued_at || n.created_at, 5)}</strong>
                      <div className="muted" style={{ fontSize: '11.5px' }}>Within 5 working days</div>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  label: 'SMS Status',
                  render: n => (
                    <Badge tone={n.status === 'sent' ? 'green' : n.status === 'failed' ? 'red' : 'amber'}>
                      {n.status === 'sent' ? '✓ Sent' : n.status}
                    </Badge>
                  ),
                },
                {
                  key: 'action',
                  label: 'Action',
                  render: n => (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '148px' }}>
                      <Button
                        disabled={sendingId === n.id}
                        onClick={() => handleQuickSend(n)}
                        style={{ padding: '7px 12px', fontSize: '12px', width: '100%' }}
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
                        style={{ padding: '7px 10px', fontSize: '12px', width: '100%' }}
                      >
                        📲 Phone SIM / Preview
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

      {/* REAL SMS DISPATCH & PHONE SIM / QR MODAL */}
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
            padding: '16px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '580px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.22)',
              border: '1px solid #e0e7e4',
              maxHeight: '92vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <div>
                <h2 style={{ margin: '0 0 4px 0', fontSize: '18px' }}>
                  Send Real SMS Payment Reminder
                </h2>
                <p className="muted" style={{ margin: '0 0 14px 0', fontSize: '13px' }}>
                  Ticket <strong>{activeNotice.ticket?.ticket_number}</strong> · Due by{' '}
                  <strong>{addWeekdays(activeNotice.ticket?.issued_at || activeNotice.created_at, 5)}</strong> at Bongabong TMO Office
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveNotice(null)}
                style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            {modalNoticeWarn && (
              <div
                style={{
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  color: '#92400e',
                  padding: '11px 14px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  marginBottom: '14px',
                  lineHeight: 1.45,
                }}
              >
                <strong>⚡ Real Phone Delivery:</strong> {modalNoticeWarn}
                <div style={{ marginTop: '6px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGatewayModal(true);
                    }}
                    style={{
                      background: '#1b4fd8',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '5px 10px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ⚙ Connect Free Android SIM Gateway (TextBee) / Semaphore
                  </button>
                </div>
              </div>
            )}

            <div style={{ marginBottom: '12px' }}>
              <label htmlFor="sms-recipient" style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                Driver’s Registered Mobile Number (Globe / Smart / DITO)
              </label>
              <input
                id="sms-recipient"
                type="tel"
                value={recipientInput}
                onChange={e => setRecipientInput(e.target.value)}
                placeholder="09171234567"
                style={{ width: '100%', fontWeight: 600 }}
              />
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label htmlFor="sms-message" style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                SMS Reminder Message (Includes Violation, Exact Amount & 5-Working-Day Deadline)
              </label>
              <textarea
                id="sms-message"
                rows={4}
                value={messageInput}
                onChange={e => setMessageInput(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', lineHeight: 1.45 }}
              />
            </div>

            {/* Instant Phone SIM QR Code Box (Works from any Laptop using the user's Phone Camera!) */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                flexWrap: 'wrap',
              }}
            >
              <img
                src={qrImageUrl}
                alt="Scan with Phone Camera to Send Real SMS"
                width={135}
                height={135}
                style={{ borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', flexShrink: 0 }}
              />
              <div style={{ flex: 1, minWidth: '210px' }}>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', marginBottom: '4px' }}>
                  📲 Send Real SMS via Your Phone SIM
                </div>
                <p className="muted" style={{ fontSize: '12px', margin: '0 0 10px 0', lineHeight: 1.45 }}>
                  1. Scan this QR code with your phone camera (or click <strong>Open Phone SMS App</strong> below if on mobile).<br />
                  2. Your phone’s SMS app will open addressed to <strong>{recipientInput || 'the driver'}</strong> with the exact reminder message.<br />
                  3. Tap <strong>Send</strong> on your phone, then click <strong>✓ Confirm Sent via Phone SIM</strong>.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <a
                    className="button secondary"
                    href={`sms:${encodeURIComponent(recipientInput)}?body=${encodeURIComponent(messageInput)}`}
                    onClick={() => {
                      handleQuickSend(activeNotice, recipientInput, messageInput, true);
                    }}
                    style={{ fontSize: '12px', textDecoration: 'none', padding: '6px 10px' }}
                  >
                    📱 Open Phone SMS App
                  </a>
                  <Button
                    variant="secondary"
                    disabled={sendingId === activeNotice.id}
                    onClick={() => handleQuickSend(activeNotice, recipientInput, messageInput, true)}
                    style={{ fontSize: '12px', padding: '6px 10px' }}
                  >
                    ✓ Confirm Sent via Phone SIM
                  </Button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <Button variant="secondary" onClick={() => setShowGatewayModal(true)} style={{ fontSize: '12.5px' }}>
                ⚙ Configure Cloud / Android API Gateway
              </Button>

              <div style={{ display: 'flex', gap: '8px' }}>
                <Button variant="secondary" onClick={() => setActiveNotice(null)}>
                  Cancel
                </Button>
                <Button
                  disabled={sendingId === activeNotice.id}
                  onClick={() => handleQuickSend(activeNotice, recipientInput, messageInput, false)}
                >
                  {sendingId === activeNotice.id ? 'Transmitting…' : '✉ Send via SMS Gateway'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AUTOMATIC SMS GATEWAY CONFIGURATION & TEST MODAL */}
      {showGatewayModal && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(16, 46, 42, 0.68)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '560px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
              border: '1px solid #e0e7e4',
              maxHeight: '92vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '18px' }}>⚙ Configure Real SMS Gateway</h2>
              <button
                type="button"
                onClick={() => setShowGatewayModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            <p className="muted" style={{ fontSize: '13px', margin: '0 0 16px 0', lineHeight: 1.5 }}>
              Connect an SMS provider so clicking <strong>✉ Send SMS</strong> (or issuing a ticket) automatically sends a real text message to the driver’s registered Philippine mobile number.
            </p>

            {gwFeedback && <p role="status" className="success" style={{ marginBottom: '12px' }}>{gwFeedback}</p>}
            {gwError && <p role="alert" className="error" style={{ marginBottom: '12px' }}>{gwError}</p>}

            <form onSubmit={handleSaveGateway}>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                  SMS Gateway Provider
                </label>
                <select
                  value={gwProvider}
                  onChange={e => setGwProvider(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="tmda_sim_gateway">TrafficGuard Built-in Android SIM Gateway (Auto-Configured via TMDA App)</option>
                  <option value="textbee">TextBee.dev — Free External Android Phone SIM Gateway</option>
                  <option value="semaphore">Semaphore PH (api.semaphore.co)</option>
                  <option value="philsms">PhilSMS (app.philsms.com)</option>
                  <option value="iprog">IPROG SMS PH (sms.iprogtech.com)</option>
                  <option value="custom">Custom HTTP SMS Webhook</option>
                </select>
              </div>

              {gwProvider === 'textbee' && (
                <div
                  style={{
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '12px',
                    color: '#1e3a8a',
                    marginBottom: '12px',
                    lineHeight: 1.5,
                  }}
                >
                  <strong>How to use your Android phone’s SIM card for free (TextBee.dev):</strong>
                  <ol style={{ margin: '4px 0 0 18px', padding: 0 }}>
                    <li>Open <a href="https://textbee.dev" target="_blank" rel="noreferrer"><strong>textbee.dev</strong></a>, sign in, and install the free TextBee Android app on your phone.</li>
                    <li>Generate an <strong>API Key</strong> on TextBee and scan it in the TextBee app to get your <strong>Device ID</strong>.</li>
                    <li>Paste your <strong>API Key</strong> and <strong>Device ID</strong> below — every SMS from TrafficGuard will now send automatically through your phone’s SIM!</li>
                  </ol>
                </div>
              )}

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                  API Key / Access Token {smsGateway?.has_api_key ? `(Saved: ${smsGateway.masked_api_key})` : ''}
                </label>
                <input
                  type="password"
                  value={gwApiKey}
                  onChange={e => setGwApiKey(e.target.value)}
                  placeholder={smsGateway?.has_api_key ? 'Leave blank to keep existing API Key, or paste new key' : 'Paste your API Key here'}
                  style={{ width: '100%' }}
                />
              </div>

              {gwProvider === 'textbee' && (
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                    TextBee Android Device ID
                  </label>
                  <input
                    type="text"
                    value={gwDeviceId}
                    onChange={e => setGwDeviceId(e.target.value)}
                    placeholder="e.g. 65f1a2b3c4d5e6f7a8b9c0d1"
                    style={{ width: '100%' }}
                  />
                </div>
              )}

              {(gwProvider === 'semaphore' || gwProvider === 'philsms') && (
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                    Sender Name / Sender ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={gwSenderName}
                    onChange={e => setGwSenderName(e.target.value)}
                    placeholder="Leave blank to use default approved Sender ID"
                    style={{ width: '100%' }}
                  />
                </div>
              )}

              {gwProvider === 'custom' && (
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                    Custom SMS Gateway POST Endpoint URL
                  </label>
                  <input
                    type="url"
                    value={gwCustomUrl}
                    onChange={e => setGwCustomUrl(e.target.value)}
                    placeholder="https://your-sms-gateway.example.com/send"
                    style={{ width: '100%' }}
                  />
                </div>
              )}

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={gwAutoSend}
                    onChange={e => setGwAutoSend(e.target.checked)}
                  />
                  <span>Automatically send SMS to the driver’s phone as soon as a ticket is issued</span>
                </label>
              </div>

              {/* Live Test SMS Box */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px',
                  marginBottom: '16px',
                }}
              >
                <label style={{ display: 'block', fontWeight: 600, fontSize: '12.5px', marginBottom: '6px' }}>
                  📲 Test Real SMS Delivery to a Phone Number
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="tel"
                    value={gwTestPhone}
                    onChange={e => setGwTestPhone(e.target.value)}
                    placeholder="Enter mobile number (e.g. 09171234567)"
                    style={{ flex: 1 }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={gwTesting}
                    onClick={handleTestGateway}
                  >
                    {gwTesting ? 'Sending Test…' : 'Send Test SMS'}
                  </Button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <Button type="button" variant="secondary" onClick={() => setShowGatewayModal(false)}>
                  Close
                </Button>
                <Button type="submit" disabled={gwSaving}>
                  {gwSaving ? 'Saving…' : 'Save SMS Gateway'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
