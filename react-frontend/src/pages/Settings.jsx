import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import { errorMessage } from '../api/client';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';

export default function Settings() {
  const { user, signOut } = useAuth();
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function handleConfirmSignOut() {
    setBusy(true);
    setError('');
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
      setShowConfirm(false);
    }
  }

  return (
    <>
      <PageHeading title="Settings" subtitle="Your account and connected services." />

      {error && <p role="alert" className="error">{error}</p>}

      <Card title="Account Profile">
        <div className="details">
          <dl>
            <div><dt>Name</dt><dd>{user.name}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            <div><dt>Role</dt><dd>System administrator</dd></div>
            <div><dt>Office</dt><dd>Bongabong Municipal Traffic Management Office</dd></div>
          </dl>
        </div>
      </Card>

      <Card title="Session & Security">
        <div className="details" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '15px' }}>Sign Out Administrator</h3>
            <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
              Safely end your active administrator session and return to the sign in page.
            </p>
          </div>
          <Button variant="danger" onClick={() => setShowConfirm(true)}>
            Sign Out
          </Button>
        </div>
      </Card>

      <Card title="SMS service">
        <div className="details">
          <p>No SMS provider is configured.</p>
          <p className="muted">New ticket notices remain in the notification outbox. Contact your system administrator to connect a provider.</p>
        </div>
      </Card>

      {/* Confirmation Modal */}
      {showConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(16, 46, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '440px',
              width: '100%',
              padding: '28px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
              border: '1px solid #e0e7e4',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '10px',
                  background: '#fff0ed',
                  color: '#b05249',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: '22px',
                  flexShrink: 0,
                }}
              >
                ⚠
              </div>
              <div>
                <h3 id="confirm-modal-title" style={{ margin: 0, fontSize: '18px', color: '#1a332d' }}>
                  Confirm Sign Out
                </h3>
                <small style={{ color: '#7a8787' }}>TrafficGuard Administrator</small>
              </div>
            </div>

            <p style={{ fontSize: '14px', color: '#4a5b57', lineHeight: 1.6, margin: '0 0 24px 0' }}>
              Sigurado ka bang nais mong mag-sign out? Mawawalan ka ng access sa dashboard hanggang sa mag-log in ka ulit.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setShowConfirm(false)}
              >
                No, Stay
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={handleConfirmSignOut}
              >
                {busy ? 'Signing out…' : 'Yes, Sign Out'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
