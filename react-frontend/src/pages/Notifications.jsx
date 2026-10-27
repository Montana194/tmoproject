import { useState } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../hooks/useApi';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import List from '../components/ui/List';
import Badge from '../components/ui/Badge';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';

const labelMap = {
  queued: 'Queued in Outbox',
  sent: 'Delivered Messages',
  failed: 'Failed Deliveries',
};

const statusOptionMap = {
  queued: 'Queued in Outbox',
  sent: 'Successfully Sent',
  failed: 'Delivery Failed',
};

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const request = useApi('/api/notifications', { page, status });
  const overview = useApi('/api/dashboard');
  const counts = overview.data?.data.sms_counts;

  return (
    <>
      <PageHeading
        title="SMS Violation Notifications"
        subtitle="Monitor automated SMS violation notices dispatched to apprehended drivers."
      />
      {counts && (
        <div className="stats three">
          {['queued', 'sent', 'failed'].map(key => (
            <Counter
              key={key}
              label={labelMap[key] || `Messages ${key}`}
              value={counts[key]}
              icon="✉"
            />
          ))}
        </div>
      )}
      <div className="info-strip">
        SMS Gateway Notice: Automatic SMS delivery is currently in local staging mode. Violation
        notices are preserved in the outbox and will dispatch automatically once an SMS gateway (such
        as Semaphore or Twilio) is connected.
      </div>
      <Card
        title="Notification Dispatch Log"
        subtitle="Live delivery logs and status updates for driver violation notices"
        action={
          <select
            aria-label="Filter notification status"
            value={status}
            onChange={e => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Delivery Statuses</option>
            {['queued', 'sent', 'failed'].map(s => (
              <option key={s} value={s}>
                {statusOptionMap[s] || s}
              </option>
            ))}
          </select>
        }
      >
        <RequestState {...request} />
        {!request.loading && !request.error && (
          <>
            <List
              items={request.data?.data}
              columns={[
                {
                  key: 'ticket',
                  label: 'Citation Ticket No.',
                  render: n => (
                    <Link to={`/tickets?search=${encodeURIComponent(n.ticket.ticket_number)}`}>
                      {n.ticket.ticket_number}
                    </Link>
                  ),
                },
                { key: 'recipient', label: 'Recipient Mobile' },
                {
                  key: 'type',
                  label: 'Notice Type',
                  render: () => 'Traffic Violation Notice',
                },
                {
                  key: 'status',
                  label: 'Delivery Status',
                  render: n => (
                    <Badge tone={n.status === 'queued' ? 'amber' : 'blue'}>
                      {statusOptionMap[n.status] || n.status}
                    </Badge>
                  ),
                },
                {
                  key: 'updated_at',
                  label: 'Last Updated',
                  render: n => new Date(n.updated_at).toLocaleString('en-PH'),
                },
              ]}
              empty="No SMS notification records found."
            />
            <Pagination data={request.data} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
