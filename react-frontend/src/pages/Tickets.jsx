import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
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
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const request = useApi('/api/tickets', { search, page });
  const overview = useApi('/api/dashboard');
  const data = overview.data?.data;
  const ticket = selected && request.data?.data.find(t => t.id === selected);

  const columns = [
    {
      key: 'ticket_number',
      label: 'Ticket No.',
      render: t => (
        <button className="record-link" onClick={() => setSelected(t.id)}>
          {t.ticket_number}
        </button>
      ),
    },
    {
      key: 'driver',
      label: 'Driver Name',
      render: t => (
        <Link to={`/drivers/${t.driver_id}`}>
          {t.driver?.first_name} {t.driver?.last_name}
        </Link>
      ),
    },
    { key: 'violation', label: 'Violation Type' },
    { key: 'status', label: 'Ticket Status', render: t => <Badge>{t.status}</Badge> },
  ];

  return (
    <>
      <PageHeading
        title={history ? 'Traffic Offense History' : 'Violation Tickets & Citations'}
        subtitle={
          history
            ? 'Audit log of recorded traffic infractions and linked driver offense histories.'
            : 'Monitor, inspect, and verify field-issued citation tickets.'
        }
      />
      {data && (
        <div className="stats three">
          <Counter label="Total Citations" value={data.total_tickets} />
          <Counter label="Issued This Month" value={data.tickets_this_month} />
          <Counter label="Pending SMS Delivery" value={data.sms_counts.queued} />
        </div>
      )}
      <div className="ticket-layout">
        <Card title={history ? 'Recorded Infractions Log' : 'Field Citation Tickets'}>
          <div className="filters">
            <input
              type="search"
              aria-label="Search tickets"
              maxLength={100}
              placeholder="Search by ticket number, driver name, or violation type..."
              value={search}
              onChange={e => {
                setParams(e.target.value ? { search: e.target.value } : {});
                setPage(1);
                setSelected(null);
              }}
            />
          </div>
          <RequestState {...request} />
          {!request.loading && !request.error && (
            <>
              <List
                columns={columns}
                items={request.data?.data}
                empty="No citation tickets found matching your search."
              />
              <Pagination data={request.data} onPage={setPage} />
            </>
          )}
        </Card>
        <Card title="Citation Details" className="ticket-details">
          {ticket ? (
            <div className="details">
              <h2 className="ticket-number">{ticket.ticket_number}</h2>
              <p className="muted">{new Date(ticket.issued_at).toLocaleString('en-PH')}</p>
              <Badge>{ticket.status}</Badge>
              <dl>
                {[
                  ['Driver Name', `${ticket.driver?.first_name} ${ticket.driver?.last_name}`],
                  ['Violation Infraction', ticket.violation],
                  ['Location of Incident', ticket.location],
                  ['Apprehending Officer', ticket.officer?.name || '—'],
                  ['Assessed Fine', `₱${Number(ticket.fine_amount).toFixed(2)}`],
                  ['Officer Remarks', ticket.remarks || 'No remarks provided.'],
                  ['SMS Notification', ticket.notification?.status || 'Not dispatched'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <Button
                variant="secondary"
                className="full"
                onClick={() =>
                  downloadFile(
                    `${ticket.ticket_number}.txt`,
                    [
                      `TrafficGuard Citation Record — ${ticket.ticket_number}`,
                      `Driver: ${ticket.driver?.first_name} ${ticket.driver?.last_name}`,
                      `Violation: ${ticket.violation}`,
                      `Location: ${ticket.location}`,
                      `Fine Amount: PHP ${ticket.fine_amount}`,
                      `Apprehending Officer: ${ticket.officer?.name || '—'}`,
                      `Issued: ${ticket.issued_at}`,
                      `Status: ${ticket.status}`,
                      `Remarks: ${ticket.remarks || 'None'}`,
                    ].join('\n')
                  )
                }
              >
                Download Citation Summary (.txt)
              </Button>
            </div>
          ) : (
            <p className="empty">Select a citation ticket from the list to view its complete details.</p>
          )}
        </Card>
      </div>
    </>
  );
}
