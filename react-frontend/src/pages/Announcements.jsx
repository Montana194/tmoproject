import { useState } from 'react';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import PageHeading from '../components/ui/PageHeading';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import RequestState from '../components/ui/RequestState';

const CATEGORY_TONE = {
  Urgent: 'amber',
  'Traffic Alert': 'amber',
  Policy: 'green',
  Advisory: 'gray',
};

export default function Announcements() {
  const req = useApi('/api/announcements');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Advisory');
  const [body, setBody] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');

  const items = req.data?.data || [];

  async function publish(e) {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    setErr('');
    try {
      await client.post('/api/announcements', {
        title,
        category,
        body,
        is_pinned: isPinned,
      });
      setTitle('');
      setBody('');
      setIsPinned(false);
      setNotice('Important TMO announcement published for all drivers.');
      req.retry();
    } catch (error) {
      setErr(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    setErr('');
    setNotice('');
    try {
      await client.delete(`/api/announcements/${id}`);
      setNotice('Announcement removed.');
      req.retry();
    } catch (error) {
      setErr(errorMessage(error));
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="PUBLIC ADVISORY & DRIVER PORTAL"
        title="TMO Important Announcements"
        subtitle="Publish official traffic advisories, road closures, helmet/attire reminders, and settlement notices visible to all drivers."
      />

      {notice && <div className="success" role="status">{notice}</div>}
      {err && <div className="error" role="alert">{err}</div>}

      <div className="split" style={{ display: 'grid', gap: '20px', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <Card title="Post New Announcement" subtitle="Drivers will immediately see this on their Driver Portal.">
          <form onSubmit={publish} style={{ display: 'grid', gap: '14px' }}>
            <div>
              <label htmlFor="ann-title">Title *</label>
              <input
                id="ann-title"
                type="text"
                maxLength={180}
                required
                placeholder="e.g. Road Closure at Poblacion Market"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="ann-category">Category</label>
              <select
                id="ann-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Advisory">Advisory</option>
                <option value="Urgent">Urgent</option>
                <option value="Traffic Alert">Traffic Alert</option>
                <option value="Policy">Policy</option>
              </select>
            </div>

            <div>
              <label htmlFor="ann-body">Announcement Message *</label>
              <textarea
                id="ann-body"
                rows={4}
                maxLength={3000}
                required
                placeholder="Write the full announcement details for Bongabong drivers..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                style={{ width: 'auto' }}
              />
              Pin this announcement to the top
            </label>

            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Publishing…' : '📢 Publish Announcement'}
            </Button>
          </form>
        </Card>

        <Card title={`Published Announcements (${items.length})`} subtitle="Visible to all drivers and users on the web portal.">
          <RequestState loading={req.loading} error={req.error} retry={req.retry} />
          {!req.loading && !req.error && items.length === 0 && (
            <div className="empty">No announcements published yet.</div>
          )}
          <div style={{ display: 'grid', gap: '12px' }}>
            {items.map((a) => (
              <div
                key={a.id}
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  border: a.is_pinned ? '1.5px solid #f59e0b' : '1px solid #e2e8f0',
                  background: a.is_pinned ? '#fffbeb' : '#f8fafc',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    {a.is_pinned && <Badge tone="amber">📌 PINNED</Badge>}
                    <Badge tone={CATEGORY_TONE[a.category] || 'gray'}>{a.category}</Badge>
                  </div>
                  <Button variant="secondary" onClick={() => remove(a.id)} style={{ padding: '4px 10px', fontSize: '12px' }}>
                    Delete
                  </Button>
                </div>
                <strong style={{ display: 'block', marginTop: '8px', color: '#0f172a' }}>{a.title}</strong>
                <p style={{ margin: '6px 0 8px', fontSize: '0.9rem', color: '#334155', lineHeight: 1.5 }}>{a.body}</p>
                <small style={{ color: '#64748b' }}>
                  Published {a.published_at ? new Date(a.published_at).toLocaleString('en-PH') : ''}
                  {a.author?.name ? ` · ${a.author.name}` : ''}
                </small>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
