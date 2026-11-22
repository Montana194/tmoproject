import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';

export default function Settings() {
  const { user, signOut } = useAuth();
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const smsReq = useApi('/api/sms-settings');
  const smsGateway = smsReq.data?.data;

  const [provider, setProvider] = useState('textbee');
  const [apiKey, setApiKey] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [senderName, setSenderName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [autoSend, setAutoSend] = useState(true);
  const [savingSms, setSavingSms] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testingSms, setTestingSms] = useState(false);
  const [smsSuccess, setSmsSuccess] = useState('');
  const [smsError, setSmsError] = useState('');

  useEffect(() => {
    if (smsGateway) {
      setProvider(smsGateway.provider && smsGateway.provider !== 'none' ? smsGateway.provider : 'textbee');
      setDeviceId(smsGateway.device_id || '');
      setSenderName(smsGateway.sender_name || '');
      setCustomUrl(smsGateway.custom_url || '');
      setAutoSend(smsGateway.auto_send_on_ticket ?? true);
    }
  }, [smsGateway]);

  async function handleSaveSms(e) {
    if (e) e.preventDefault();
    setSavingSms(true);
    setSmsSuccess('');
    setSmsError('');
    try {
      const payload = {
        provider,
        device_id: deviceId,
        sender_name: senderName,
        custom_url: customUrl,
        auto_send_on_ticket: autoSend,
      };
      if (apiKey.trim() !== '') {
        payload.api_key = apiKey.trim();
      }
      const res = await client.post('/api/sms-settings', payload);
      setSmsSuccess(res.data?.message || 'SMS Gateway configuration saved.');
      setApiKey('');
      smsReq.retry();
    } catch (err) {
      setSmsError(errorMessage(err));
    } finally {
      setSavingSms(false);
    }
  }

  async function handleTestSms() {
    if (!testPhone.trim()) {
      setSmsError('Enter a Philippine phone number (e.g. 09171234567) to receive the test SMS.');
      return;
    }
    setTestingSms(true);
    setSmsSuccess('');
    setSmsError('');
    try {
      const payload = {
        provider,
        device_id: deviceId,
        sender_name: senderName,
        custom_url: customUrl,
        auto_send_on_ticket: autoSend,
      };
      if (apiKey.trim() !== '') {
        payload.api_key = apiKey.trim();
      }
      await client.post('/api/sms-settings', payload);
      const res = await client.post('/api/sms-settings/test', { recipient: testPhone.trim() });
      setSmsSuccess(res.data?.message || 'Test SMS sent successfully!');
      setApiKey('');
      smsReq.retry();
    } catch (err) {
      setSmsError(err.response?.data?.message || errorMessage(err));
    } finally {
      setTestingSms(false);
    }
  }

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
      <PageHeading title="Settings" subtitle="Your account and real SMS gateway configuration." />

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

      <Card
        title="Real SMS Gateway Service (Globe / Smart / DITO)"
        subtitle={
          smsGateway?.is_configured
            ? `✓ Active Provider: ${smsGateway.provider.toUpperCase()} — Real SMS reminders are enabled.`
            : 'Connect a Free Android SIM Gateway (TextBee) or Philippine SMS API (Semaphore / PhilSMS / IPROG) to send real text messages to drivers.'
        }
      >
        {smsSuccess && <p role="status" className="success">{smsSuccess}</p>}
        {smsError && <p role="alert" className="error">{smsError}</p>}

        <form onSubmit={handleSaveSms} className="details" style={{ display: 'grid', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
              SMS Gateway Provider
            </label>
            <select value={provider} onChange={e => setProvider(e.target.value)} style={{ width: '100%' }}>
              <option value="tmda_sim_gateway">TrafficGuard Built-in Android SIM Gateway (Auto-Configured via TMDA App)</option>
              <option value="textbee">TextBee.dev — Free External Android Phone SIM Gateway</option>
              <option value="semaphore">Semaphore PH (api.semaphore.co)</option>
              <option value="philsms">PhilSMS (app.philsms.com)</option>
              <option value="iprog">IPROG SMS PH (sms.iprogtech.com)</option>
              <option value="custom">Custom HTTP SMS Webhook</option>
            </select>
          </div>

          {provider === 'textbee' && (
            <div
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '8px',
                padding: '10px 14px',
                fontSize: '12.5px',
                color: '#1e3a8a',
                lineHeight: 1.5,
              }}
            >
              <strong>Free Android Phone SIM Gateway (TextBee.dev):</strong> Install the free TextBee app from{' '}
              <a href="https://textbee.dev" target="_blank" rel="noreferrer"><strong>textbee.dev</strong></a> on your Android phone, paste your{' '}
              <strong>API Key</strong> and <strong>Device ID</strong> below, and TrafficGuard will automatically send real SMS reminders using your phone’s SIM card!
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
              API Key / Access Token {smsGateway?.has_api_key ? `(Saved: ${smsGateway.masked_api_key})` : ''}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder={smsGateway?.has_api_key ? 'Leave blank to keep saved API Key, or enter new key' : 'Enter your SMS Gateway API Key'}
              style={{ width: '100%' }}
            />
          </div>

          {provider === 'textbee' && (
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                TextBee Android Device ID
              </label>
              <input
                type="text"
                value={deviceId}
                onChange={e => setDeviceId(e.target.value)}
                placeholder="e.g. 65f1a2b3c4d5e6f7a8b9c0d1"
                style={{ width: '100%' }}
              />
            </div>
          )}

          {(provider === 'semaphore' || provider === 'philsms') && (
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                Sender Name / Sender ID (Optional)
              </label>
              <input
                type="text"
                value={senderName}
                onChange={e => setSenderName(e.target.value)}
                placeholder="Leave blank to use default approved Sender ID"
                style={{ width: '100%' }}
              />
            </div>
          )}

          {provider === 'custom' && (
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '5px', fontSize: '13px' }}>
                Custom SMS Gateway POST Endpoint URL
              </label>
              <input
                type="url"
                value={customUrl}
                onChange={e => setCustomUrl(e.target.value)}
                placeholder="https://your-gateway.example.com/api/sms"
                style={{ width: '100%' }}
              />
            </div>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoSend}
              onChange={e => setAutoSend(e.target.checked)}
            />
            <span>Automatically send real SMS reminder to the driver’s phone as soon as a ticket is issued</span>
          </label>

          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              gap: '10px',
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <input
              type="tel"
              value={testPhone}
              onChange={e => setTestPhone(e.target.value)}
              placeholder="Test recipient mobile no. (e.g. 09171234567)"
              style={{ flex: 1, minWidth: '220px' }}
            />
            <Button type="button" variant="secondary" disabled={testingSms} onClick={handleTestSms}>
              {testingSms ? 'Sending Test…' : '📲 Send Test SMS'}
            </Button>
            <Button type="submit" disabled={savingSms}>
              {savingSms ? 'Saving…' : 'Save SMS Settings'}
            </Button>
          </div>
        </form>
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
              Do you really want to sign out? You will need to sign in again to access the dashboard.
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
