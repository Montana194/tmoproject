import { useAuth } from '../context/AuthProvider';
import Card from '../components/ui/Card';
import PageHeading from '../components/ui/PageHeading';

export default function Settings() {
  const { user } = useAuth();
  return (
    <>
      <PageHeading
        title="System & Account Settings"
        subtitle="Manage administrative credentials and connected municipal enforcement services."
      />
      <Card title="Administrator Profile">
        <div className="details">
          <dl>
            <div>
              <dt>Full Name</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>Official Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Assigned System Role</dt>
              <dd>System Administrator</dd>
            </div>
            <div>
              <dt>Enforcement Agency</dt>
              <dd>Municipal Traffic Management Office (Bongabong, Oriental Mindoro)</dd>
            </div>
          </dl>
        </div>
      </Card>
      <Card title="SMS Gateway Integration">
        <div className="details">
          <p>
            <strong>Gateway Status:</strong> Local Outbox Staging (No External Provider Connected)
          </p>
          <p className="muted">
            Violation notices issued by field officers are safely recorded and queued in the local
            outbox. Connecting an active SMS gateway service (such as Semaphore or Twilio) will
            enable automated real-time dispatch to driver mobile numbers.
          </p>
        </div>
      </Card>
    </>
  );
}
