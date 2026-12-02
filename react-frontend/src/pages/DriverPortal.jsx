import { useState } from 'react';
import useApi from '../hooks/useApi';
import PageHeading from '../components/ui/PageHeading';
import Counter from '../components/ui/Counter';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';
import PaymentReceiptModal from '../components/PaymentReceiptModal';

export default function DriverPortal() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [receiptTicket, setReceiptTicket] = useState(null);

  const overviewReq = useApi('/api/driver-portal/overview');
  const ticketsReq = useApi('/api/driver-portal/tickets', {
    status: statusFilter,
    page,
    per_page: perPage,
  });

  const data = overviewReq.data?.data || {};
  const driver = data.driver;
  const expiry = data.expiry || {};
  const summary = data.summary || {};
  const announcements = data.announcements || [];
  const reminders = data.tmo_reminders || [];
  const characterGuide = data.character_guide || [];
  const tickets = ticketsReq.data?.data || [];

  const expiryTone =
    expiry.expiry_stage === 'expired' || expiry.expiry_stage === '1_week'
      ? { bg: '#FEF2F2', border: '#FCA5A5', text: '#991B1B', badge: 'red' }
      : expiry.expiry_stage === '1_month'
      ? { bg: '#FFFBEB', border: '#FCD34D', text: '#92400E', badge: 'amber' }
      : { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46', badge: 'green' };

  return (
    <>
      <PageHeading
        eyebrow="MOTORIST & DRIVER PORTAL"
        title={driver ? `Welcome, ${driver.first_name} ${driver.last_name}` : 'Driver Account Portal'}
        subtitle={
          driver
            ? `License / ID: ${driver.license_number || 'Not yet set'} · View TMO announcements, violations, license alerts, and safety reminders.`
            : 'View important TMO announcements, your traffic citations, and road safety guidelines.'
        }
      />

      {/* LICENSE EXPIRATION BANNER (1-MONTH & 1-WEEK REMINDERS) */}
      <div
        role="status"
        style={{
          background: expiryTone.bg,
          border: `1.5px solid ${expiryTone.border}`,
          color: expiryTone.text,
          padding: '16px 20px',
          borderRadius: '14px',
          marginBottom: '22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <strong style={{ fontSize: '14.5px', display: 'block', marginBottom: '4px' }}>
            🪪 Driver’s License Expiration Status
          </strong>
          <span style={{ fontSize: '13.5px' }}>{expiry.expiry_message || 'Checking license status…'}</span>
        </div>
        {expiry.license_expiry_date && (
          <Badge tone={expiryTone.badge}>
            Expiry: {expiry.license_expiry_date}
          </Badge>
        )}
      </div>

      {/* IMPORTANT TMO ANNOUNCEMENTS */}
      <div style={{ marginBottom: '22px' }}>
        <Card
          title="📢 Important TMO Announcements"
          subtitle="Official advisories, road alerts, and policy updates from the Bongabong Traffic Management Office."
        >
          {announcements.length === 0 ? (
            <div className="empty">No active TMO announcements at the moment.</div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {announcements.map((a) => (
                <div
                  key={a.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '12px',
                    border: a.is_pinned || a.category === 'Urgent' ? '1.5px solid #f59e0b' : '1px solid #e2e8f0',
                    background: a.is_pinned || a.category === 'Urgent' ? '#fffbeb' : '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {a.is_pinned && <Badge tone="amber">📌 PINNED</Badge>}
                      <Badge tone={a.category === 'Urgent' || a.category === 'Traffic Alert' ? 'amber' : a.category === 'Policy' ? 'green' : 'gray'}>
                        {a.category || 'Advisory'}
                      </Badge>
                    </div>
                    <small style={{ color: '#64748b' }}>
                      {a.published_at ? new Date(a.published_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : ''}
                    </small>
                  </div>
                  <strong style={{ display: 'block', fontSize: '1rem', color: '#0f172a', marginBottom: '4px' }}>
                    {a.title}
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155', lineHeight: 1.55 }}>
                    {a.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="stats three" style={{ marginBottom: '22px' }}>
        <Counter
          label="Total Citations"
          value={summary.total_tickets ?? 0}
          detail="Recorded Bongabong TMO tickets"
          tone={1}
          icon="▤"
        />
        <Counter
          label="Unpaid Fines"
          value={summary.unpaid_tickets ?? 0}
          detail={`₱${Number(summary.unpaid_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })} due at Cashier`}
          tone={2}
          icon="⏳"
        />
        <Counter
          label="Settled / Paid"
          value={summary.paid_tickets ?? 0}
          detail="Cleared citations"
          tone={0}
          icon="✓"
        />
      </div>

      {/* TMO SAFETY & GEAR REMINDERS (HELMET, LICENSE, CLOTHING) */}
      <Card
        title="TMO Roadside Gear & Attire Reminders"
        subtitle="Always prepare these required items before driving in Bongabong, Oriental Mindoro."
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', padding: '18px' }}>
          {reminders.map((r, idx) => (
            <div
              key={idx}
              style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '16px',
              }}
            >
              <div style={{ fontSize: '26px', marginBottom: '8px' }}>{r.icon}</div>
              <h3 style={{ fontSize: '15px', marginBottom: '6px' }}>{r.title}</h3>
              <p className="muted" style={{ fontSize: '13px', margin: 0 }}>{r.detail}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* CHARACTER & OFFENSE INFORMATION */}
      <Card
        title="Driver Character & Offense Information"
        subtitle="Important rules on road discipline, repeat offense penalties, and fine settlement."
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', padding: '18px' }}>
          {characterGuide.map((c, idx) => (
            <div
              key={idx}
              style={{
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                borderRadius: '14px',
                padding: '16px',
              }}
            >
              <h3 style={{ fontSize: '14.5px', color: '#1E3A8A', marginBottom: '6px' }}>{c.title}</h3>
              <p style={{ fontSize: '13px', color: '#1E40AF', margin: 0, lineHeight: 1.5 }}>{c.detail}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* DRIVER'S VIOLATION HISTORY WITH PAGINATION */}
      <Card
        title="My Traffic Violations"
        subtitle="Your official citations and payment status."
      >
        <div className="filters" style={{ gap: '8px' }}>
          {[
            ['all', 'All Violations'],
            ['unpaid', '⏳ Unpaid'],
            ['paid', '✓ Paid'],
          ].map(([val, label]) => (
            <Button
              key={val}
              variant={statusFilter === val ? 'primary' : 'secondary'}
              onClick={() => { setStatusFilter(val); setPage(1); }}
            >
              {label}
            </Button>
          ))}
        </div>

        <RequestState
          loading={ticketsReq.loading}
          error={ticketsReq.error}
          retry={ticketsReq.retry}
        />

        {!ticketsReq.loading && !ticketsReq.error && tickets.length === 0 && (
          <div className="empty">
            <strong>No violations recorded</strong>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem' }}>
              Keep driving safely and following Bongabong traffic rules!
            </p>
          </div>
        )}

        {tickets.length > 0 && (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ticket #</th>
                    <th>Violation(s)</th>
                    <th>Location</th>
                    <th>Fine</th>
                    <th>Issued Date</th>
                    <th>Status</th>
                    <th>Receipt (Resibo)</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((t) => (
                    <tr key={t.id}>
                      <td className="mono"><strong>{t.ticket_number}</strong></td>
                      <td>{t.violation}</td>
                      <td>{t.location}</td>
                      <td><strong>₱{Number(t.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong></td>
                      <td>{t.issued_at ? new Date(t.issued_at).toLocaleDateString('en-PH') : '—'}</td>
                      <td>
                        <Badge tone={t.status === 'paid' ? 'green' : 'amber'}>
                          {String(t.status || 'unpaid').toUpperCase()}
                        </Badge>
                      </td>
                      <td>
                        {t.status === 'paid' ? (
                          <Button
                            variant="primary"
                            onClick={() => setReceiptTicket({ ...t, driver })}
                          >
                            🧾 View / Print Receipt
                          </Button>
                        ) : (
                          <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                            Pay at TMO Cashier
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              data={ticketsReq.data}
              onPage={setPage}
              perPage={perPage}
              onPerPage={(n) => { setPerPage(n); setPage(1); }}
            />
          </>
        )}
      </Card>

      <PaymentReceiptModal
        ticket={receiptTicket}
        onClose={() => setReceiptTicket(null)}
      />
    </>
  );
}
