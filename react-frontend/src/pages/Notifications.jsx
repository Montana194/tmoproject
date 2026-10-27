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
export default function Notifications() {
  const [page, setPage] = useState(1), [status, setStatus] = useState('');
  const request = useApi('/api/notifications', { page, status });
  const overview = useApi('/api/dashboard');
  const counts = overview.data?.data.sms_counts;
  return <><PageHeading title="SMS notifications" subtitle="Monitor violation notices for registered driver numbers." />{counts && <div className="stats three">{['queued', 'sent', 'failed'].map(key => <Counter key={key} label={`Messages ${key}`} value={counts[key]} icon="✉" />)}</div>}<div className="info-strip">SMS delivery is not configured. Ticket notices are saved in the outbox and remain queued until a provider is connected.</div><Card title="Notification log" subtitle="Delivery status reflects stored provider results." action={<select aria-label="Filter notification status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{['queued', 'sent', 'failed'].map(s => <option key={s}>{s}</option>)}</select>}><RequestState {...request} />{!request.loading && !request.error && <><List items={request.data?.data} columns={[{ key: 'ticket', label: 'Ticket no.', render: n => <Link to={`/tickets?search=${encodeURIComponent(n.ticket.ticket_number)}`}>{n.ticket.ticket_number}</Link> }, { key: 'recipient', label: 'Recipient' }, { key: 'type', label: 'Type', render: () => 'New violation' }, { key: 'status', label: 'Status', render: n => <Badge tone={n.status === 'queued' ? 'amber' : 'blue'}>{n.status}</Badge> }, { key: 'updated_at', label: 'Updated', render: n => new Date(n.updated_at).toLocaleString('en-PH') }]} empty="No notification records yet." /><Pagination data={request.data} onPage={setPage} /></>}</Card></>;
}
