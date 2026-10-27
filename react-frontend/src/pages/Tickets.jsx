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
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const request = useApi('/api/tickets', { search, page });
  const overview = useApi('/api/dashboard');
  const data = overview.data?.data;
  const ticket = selected && request.data?.data.find(t => t.id === selected);
  const columns = [{ key: 'ticket_number', label: 'Ticket', render: t => <button className="record-link" onClick={() => setSelected(t.id)}>{t.ticket_number}</button> }, { key: 'driver', label: 'Driver', render: t => <Link to={`/drivers/${t.driver_id}`}>{t.driver?.first_name} {t.driver?.last_name}</Link> }, { key: 'violation', label: 'Violation' }, { key: 'status', label: 'Status', render: t => <Badge>{t.status}</Badge> }];
  return <><PageHeading title={history ? 'Offense history' : 'Ticket management'} subtitle={history ? 'Review recorded violations and linked driver histories.' : 'Review mobile-issued tickets and track their records.'} />
    {data && <div className="stats three"><Counter label="All tickets" value={data.total_tickets} /><Counter label="Issued this month" value={data.tickets_this_month} /><Counter label="Pending SMS" value={data.sms_counts.queued} /></div>}
    <div className="ticket-layout"><Card title={history ? 'Recorded offenses' : 'Issued traffic tickets'}><div className="filters"><input type="search" aria-label="Search tickets" maxLength={100} placeholder="⌕  Search ticket number, driver or violation" value={search} onChange={e => { setParams(e.target.value ? { search: e.target.value } : {}); setPage(1); setSelected(null); }} /></div><RequestState {...request} />{!request.loading && !request.error && <><List columns={columns} items={request.data?.data} empty="No tickets match your search." /><Pagination data={request.data} onPage={setPage} /></>}</Card>
      <Card title="Ticket details" className="ticket-details">{ticket ? <div className="details"><h2 className="ticket-number">{ticket.ticket_number}</h2><p className="muted">{new Date(ticket.issued_at).toLocaleString('en-PH')}</p><Badge>{ticket.status}</Badge><dl>{[['Driver', `${ticket.driver?.first_name} ${ticket.driver?.last_name}`], ['Offense', ticket.violation], ['Location', ticket.location], ['Issued by', ticket.officer?.name], ['Fine', `₱${Number(ticket.fine_amount).toFixed(2)}`], ['Remarks', ticket.remarks || 'None'], ['Notification', ticket.notification?.status || 'No notice']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><Button variant="secondary" className="full" onClick={() => downloadFile(`${ticket.ticket_number}.txt`, [`TrafficGuard — ${ticket.ticket_number}`, `Driver: ${ticket.driver?.first_name} ${ticket.driver?.last_name}`, `Violation: ${ticket.violation}`, `Location: ${ticket.location}`, `Fine: PHP ${ticket.fine_amount}`, `Officer: ${ticket.officer?.name}`, `Issued: ${ticket.issued_at}`, `Status: ${ticket.status}`, `Remarks: ${ticket.remarks || ''}`].join('\n'))}>Download ticket details</Button></div> : <p className="empty">Select a ticket to view its details.</p>}</Card>
    </div></>;
}
