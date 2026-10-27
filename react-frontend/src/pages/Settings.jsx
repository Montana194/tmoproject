import { useAuth } from '../context/AuthProvider';
import Card from '../components/ui/Card';
import PageHeading from '../components/ui/PageHeading';
export default function Settings() {
  const { user } = useAuth();
  return <><PageHeading title="Settings" subtitle="Your account and connected services." /><Card title="Account"><div className="details"><dl><div><dt>Name</dt><dd>{user.name}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Role</dt><dd>System administrator</dd></div><div><dt>Office</dt><dd>Bongabong Municipal Traffic Management Office</dd></div></dl></div></Card><Card title="SMS service"><div className="details"><p>No SMS provider is configured.</p><p className="muted">New ticket notices remain in the notification outbox. Contact your system administrator to connect a provider.</p></div></Card></>;
}
