import useApi from '../hooks/useApi';
import Counter from '../components/ui/Counter';
import Button from '../components/ui/Button';
import RequestState from '../components/ui/RequestState';

export default function OfficerHome() {
  const request = useApi('/api/officer/dashboard'), data = request.data?.data;
  return (
    <>
      <h2>Today’s activity</h2>
      <p className="muted">Quick overview of your shift</p>
      <RequestState {...request} />
      {!request.loading && data && (
        <>
          <div className="stats">
            <Counter label="Tickets issued" value={data.tickets_today} note="Today" />
            <Counter label="Drivers ticketed" value={data.drivers_today} note="Today" />
          </div>
          <h2>Quick actions</h2>
          <Button to="/mobile/scan" variant="secondary" className="mobile-action">
            📷　AI License / Plate Scanner
            <small>Scan LTO license or plate with OCR</small>
          </Button>
          <Button to="/mobile/issue" variant="issue-action" className="mobile-action">
            +　Issue traffic ticket
            <small>Record a violation in the field</small>
          </Button>
          <h2>Recent tickets</h2>
          {data.recent_tickets.length ? (
            data.recent_tickets.map(t => (
              <div className="mobile-record" key={t.id}>
                <strong>{t.ticket_number}</strong>
                <span>{t.violation}</span>
              </div>
            ))
          ) : (
            <p className="empty">No tickets issued yet.</p>
          )}
          <Button to="/mobile/records" variant="secondary">View all records →</Button>
        </>
      )}
    </>
  );
}
