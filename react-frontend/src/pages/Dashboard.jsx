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

  return (
    <>
      <PageHeading
        title="Operations Overview"
        subtitle="Real-time monitoring of driver records, violation citations, and field enforcement."
        action={<Badge>LIVE SYSTEM</Badge>}
      />
      <RequestState {...request} />
      {!request.loading && data && (
        <>
          <div className="stats">
            <Counter
              label="Registered Drivers"
              value={data.total_drivers}
              note={`${data.active_drivers} active in registry`}
              icon="◎"
            />
            <Counter
              label="Citations Issued"
              value={data.total_tickets}
              note={`${data.tickets_this_month} this month`}
              icon="▤"
            />
            <Counter
              label="Repeat Offenders"
              value={data.repeat_offenders}
              note="2+ recorded violations"
              icon="!"
              tone="tone-2"
            />
            <Counter
              label="SMS Alerts Dispatched"
              value={data.sms_counts.sent}
              note={`${data.sms_counts.queued} pending delivery`}
              icon="✉"
            />
          </div>

          <div className="dashboard-grid">
            <Card
              title="Weekly Citation Activity"
              subtitle="Daily volume of violation tickets issued"
              action={<Badge>Last 7 Days</Badge>}
            >
              <div className="activity-chart">
                {data.weekly_activity.map(day => (
                  <div className="chart-column" key={day.date}>
                    <div className="chart-track">
                      <div
                        className="chart-bar"
                        style={{ height: `${(day.count / max) * 100}%` }}
                      />
                      <span>{day.count}</span>
                    </div>
                    <small>{day.day}</small>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              title="Quick Actions"
              subtitle="Frequently used administrative tools"
            >
              <div className="quick-actions">
                {[
                  ['/drivers/new', '+', 'Register New Driver', 'Enroll a driver profile'],
                  ['/tickets', '▤', 'Review Citations', 'Inspect violation tickets'],
                  ['/reports', '▥', 'Generate Reports', 'Export analytics and summaries'],
                ].map(([to, icon, title, note]) => (
                  <Link key={to} to={to}>
                    <span className="stat-icon">{icon}</span>
                    <div>
                      <strong>{title}</strong>
                      <small>{note}</small>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>
          </div>

          <Card title="Recent Citation Records">
            <List
              label="Recent citations"
              empty="No traffic citations recorded yet. Tickets issued by field officers will appear here automatically."
              items={data.recent_tickets}
              columns={[
                {
                  key: 'ticket_number',
                  label: 'Ticket No.',
                  render: t => (
                    <Link to={`/tickets?search=${encodeURIComponent(t.ticket_number)}`}>
                      {t.ticket_number}
                    </Link>
                  ),
                },
                { key: 'violation', label: 'Violation Type' },
                {
                  key: 'driver',
                  label: 'Apprehended Driver',
                  render: t =>
                    `${t.driver?.first_name || ''} ${t.driver?.last_name || ''}`.trim() || '—',
                },
                {
                  key: 'issued_at',
                  label: 'Date & Time Issued',
                  render: t => new Date(t.issued_at).toLocaleString('en-PH'),
                },
              ]}
            />
          </Card>
        </>
      )}
    </>
  );
}
