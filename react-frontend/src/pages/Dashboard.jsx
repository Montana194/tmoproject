import { Link } from 'react-router-dom';
import useApi from '../hooks/useApi';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import Badge from '../components/ui/Badge';
import List from '../components/ui/List';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
export default function Dashboard() {
  const request = useApi('/api/dashboard');
  const data = request.data?.data;
  const max = Math.max(1, ...(data?.weekly_activity || []).map(day => day.count));
  return <><PageHeading title="Operations overview" subtitle="Manage ticketing, driver records and field enforcement." action={<Badge>LIVE RECORDS</Badge>} /><RequestState {...request} />{!request.loading && data && <>
    <div className="stats"><Counter label="Registered drivers" value={data.total_drivers} note={`${data.active_drivers} active records`} icon="◎" /><Counter label="Tickets issued" value={data.total_tickets} note={`${data.tickets_this_month} this month`} icon="▤" /><Counter label="Repeat offenders" value={data.repeat_offenders} note="2 or more tickets" icon="!" tone="tone-2" /><Counter label="SMS notifications" value={data.sms_counts.sent} note={`${data.sms_counts.queued} awaiting delivery`} icon="✉" /></div>
    <div className="dashboard-grid"><Card title="Weekly ticket activity" subtitle="Tickets issued by day" action={<Badge>Last 7 days</Badge>}><div className="activity-chart">{data.weekly_activity.map(day => <div className="chart-column" key={day.date}><div className="chart-track"><div className="chart-bar" style={{ height: `${day.count / max * 100}%` }} /><span>{day.count}</span></div><small>{day.day}</small></div>)}</div></Card>
    <Card title="Quick actions" subtitle="Common administrative tasks"><div className="quick-actions">{[['/drivers/new', '+', 'Add new driver', 'Create a new profile'], ['/tickets', '▤', 'View tickets', 'Check ticket records'], ['/reports', '▥', 'Generate reports', 'Export summaries']].map(([to, icon, title, note]) => <Link key={to} to={to}><span className="stat-icon">{icon}</span><div><strong>{title}</strong><small>{note}</small></div></Link>)}</div></Card></div>
    <Card title="Recent ticket records"><List label="Recent tickets" empty="No tickets recorded yet. Tickets issued by officers appear here." items={data.recent_tickets} columns={[{ key: 'ticket_number', label: 'Ticket', render: t => <Link to={`/tickets?search=${encodeURIComponent(t.ticket_number)}`}>{t.ticket_number}</Link> }, { key: 'violation', label: 'Violation' }, { key: 'driver', label: 'Driver', render: t => `${t.driver?.first_name || ''} ${t.driver?.last_name || ''}` }, { key: 'issued_at', label: 'Issued', render: t => new Date(t.issued_at).toLocaleString('en-PH') }]} /></Card>
  </>}</>;
}
