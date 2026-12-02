import { useState } from 'react';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import PageHeading from '../components/ui/PageHeading';
import Counter from '../components/ui/Counter';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';
import PaymentReceiptModal from '../components/PaymentReceiptModal';

export default function CashierDashboard() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('unpaid');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [receiptTicket, setReceiptTicket] = useState(null);

  const summaryReq = useApi('/api/cashier/summary');
  const ticketsReq = useApi('/api/cashier/tickets', {
    search,
    status: statusFilter,
    page,
    per_page: perPage,
  });

  const summary = summaryReq.data?.data || {};
  const tickets = ticketsReq.data?.data || [];

  async function togglePayment(ticket, nextStatus) {
    setBusyId(ticket.id);
    setNotice('');
    setErrMsg('');
    try {
      const res = await client.patch(`/api/cashier/tickets/${ticket.id}/status`, { status: nextStatus });
      setNotice(res.data?.message || `Ticket ${ticket.ticket_number} updated to ${nextStatus.toUpperCase()}.`);
      if (nextStatus === 'paid') {
        setReceiptTicket(res.data?.data || { ...ticket, status: 'paid', paid_at: new Date().toISOString() });
      }
      summaryReq.retry();
      ticketsReq.retry();
    } catch (e) {
      setErrMsg(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="TREASURY & CASHIER COUNTER"
        title="Cashier Payment Terminal"
        subtitle="Verify citation fines, record official payments (Paid), or revert payment status (Unpaid)."
      />

      <div className="stats three" style={{ marginBottom: '22px' }}>
        <Counter
          label="Unpaid Queue"
          value={summary.unpaid_count ?? 0}
          detail={`₱${Number(summary.unpaid_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })} pending`}
          tone={2}
          icon="⏳"
        />
        <Counter
          label="Collected Today"
          value={`₱${Number(summary.paid_today_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`}
          detail={`${summary.paid_today_count ?? 0} ticket(s) settled today`}
          tone={0}
          icon="₱"
        />
        <Counter
          label="Total Paid Citations"
          value={summary.paid_count ?? 0}
          detail={`₱${Number(summary.paid_total_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })} total collected`}
          tone={1}
          icon="✓"
        />
      </div>

      {notice && <div className="success" role="status">{notice}</div>}
      {errMsg && <div className="error" role="alert">{errMsg}</div>}

      <Card
        title={
          statusFilter === 'paid'
            ? 'Paid Tickets Archive'
            : statusFilter === 'all'
              ? 'All Citation Records'
              : 'Citation Payment Queue'
        }
        subtitle={
          statusFilter === 'paid'
            ? 'Settled citations archived with payment date and processing cashier.'
            : statusFilter === 'all'
              ? 'Combined view of unpaid tickets and archived paid citations.'
              : 'Showing unpaid tickets waiting for settlement. Paid tickets automatically move to Paid Archive.'
        }
      >
        <div className="filters" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div className="search-field">
            <label htmlFor="cashier-search">Search Ticket #, Driver, or License #</label>
            <input
              id="cashier-search"
              type="search"
              placeholder="e.g. TCT-2026, Montaña, D01-23..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {[
              ['unpaid', `⏳ Unpaid Queue (${summary.unpaid_count ?? 0})`],
              ['paid', `📦 Paid Archive (${summary.paid_count ?? 0})`],
              ['all', 'All Records'],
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
        </div>

        <RequestState
          loading={ticketsReq.loading}
          error={ticketsReq.error}
          retry={ticketsReq.retry}
        />

        {!ticketsReq.loading && !ticketsReq.error && tickets.length === 0 && (
          <div className="empty">
            <strong>No citations found</strong>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem' }}>
              Try switching the status filter or clearing your search query.
            </p>
          </div>
        )}

        {tickets.length > 0 && (
          <>
            <div
              className="table-wrap"
              style={{
                maxHeight: '520px',
                overflowX: 'auto',
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <table style={{ minWidth: '920px' }}>
                <thead style={{ position: 'sticky', top: 0, zIndex: 1, background: '#f8fafc' }}>
                  <tr>
                    <th>Ticket #</th>
                    <th>Driver / License</th>
                    <th>Violations &amp; Location</th>
                    <th>Issued By (Officer / Admin)</th>
                    <th>Amount Due</th>
                    <th>Issued Date</th>
                    <th>Status</th>
                    <th>Cashier Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((t) => (
                    <tr key={t.id}>
                      <td className="mono"><strong>{t.ticket_number}</strong></td>
                      <td>
                        <strong>{t.driver?.first_name} {t.driver?.last_name}</strong>
                        <small>{t.driver?.license_number}</small>
                      </td>
                      <td>
                        <strong>{t.violation}</strong>
                        {t.location && <small>{t.location}</small>}
                      </td>
                      <td>
                        <strong>{t.officer?.name || 'TMO Officer / Admin'}</strong>
                      </td>
                      <td>
                        <strong>₱{Number(t.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong>
                      </td>
                      <td>
                        {t.issued_at ? new Date(t.issued_at).toLocaleDateString('en-PH') : '—'}
                        {t.paid_at && (
                          <small style={{ color: '#059669' }}>
                            Paid {new Date(t.paid_at).toLocaleDateString('en-PH')}
                            {t.processor?.name ? ` · ${t.processor.name}` : ''}
                          </small>
                        )}
                      </td>
                      <td>
                        <Badge tone={t.status === 'paid' ? 'green' : 'amber'}>
                          {String(t.status || 'unpaid').toUpperCase()}
                        </Badge>
                      </td>
                      <td>
                        {t.status !== 'paid' ? (
                          <Button
                            variant="primary"
                            disabled={busyId === t.id}
                            onClick={() => togglePayment(t, 'paid')}
                          >
                            {busyId === t.id ? 'Saving…' : '✓ Mark as Paid'}
                          </Button>
                        ) : (
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <Button
                              variant="primary"
                              onClick={() => setReceiptTicket(t)}
                            >
                              🧾 Receipt
                            </Button>
                            <Button
                              variant="secondary"
                              disabled={busyId === t.id}
                              onClick={() => togglePayment(t, 'unpaid')}
                            >
                              {busyId === t.id ? 'Saving…' : '↺ Mark Unpaid'}
                            </Button>
                          </div>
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
