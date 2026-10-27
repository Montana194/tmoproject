import useApi from '../hooks/useApi';
import Counter from '../components/ui/Counter';
import Button from '../components/ui/Button';
import RequestState from '../components/ui/RequestState';

export default function OfficerHome() {
  const request = useApi('/api/officer/dashboard');
  const data = request.data?.data;

  return (
    <>
      <h2>Today’s Enforcement Activity</h2>
      <p className="muted">Overview of your current field shift</p>
      <RequestState {...request} />
      {!request.loading && data && (
        <>
          <div className="stats">
            <Counter label="Citations Issued" value={data.tickets_today} note="This Shift" />
            <Counter label="Drivers Apprehended" value={data.drivers_today} note="This Shift" />
          </div>
          <h2>Quick Enforcement Actions</h2>
          <Button to="/mobile/issue" variant="issue-action" className="mobile-action">
            +　Issue Traffic Citation
            <small>Record an on-site violation citation</small>
          </Button>
          <Button to="/mobile/register" variant="secondary" className="mobile-action">
            ◉　Register Driver
            <small>Enroll a new driver profile at checkpoint</small>
          </Button>
          <h2>Recent Field Citations</h2>
          {data.recent_tickets.length ? (
            data.recent_tickets.map(t => (
              <div className="mobile-record" key={t.id}>
                <strong>{t.ticket_number}</strong>
                <span>{t.violation}</span>
              </div>
            ))
          ) : (
            <p className="empty">No citations issued yet during this shift.</p>
          )}
          <Button to="/mobile/records" variant="secondary">
            View All Shift Records →
          </Button>
        </>
      )}
    </>
  );
}
