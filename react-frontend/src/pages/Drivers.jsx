import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import { approveDriver } from '../api/drivers';
import { exportCsv } from '../api/download';
import Card from '../components/ui/Card';
import List from '../components/ui/List';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';

export default function Drivers() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [confirmingId, setConfirmingId] = useState(null);
  const [actionMessage, setActionMessage] = useState('');
  const search = params.get('search') || '';
  const request = useApi('/api/drivers', { search, status, page, per_page: perPage });

  async function handleConfirm(driver) {
    setConfirmingId(driver.id);
    setActionMessage('');
    setExportError('');
    try {
      await approveDriver(driver.id);
      setActionMessage(`${driver.first_name} ${driver.last_name} has been confirmed and activated.`);
      request.retry();
    } catch (e) {
      setExportError(errorMessage(e));
    } finally {
      setConfirmingId(null);
    }
  }

  async function download() {
    setExporting(true);
    setExportError('');
    try {
      let rows = [], nextPage = 1, lastPage = 1;
      do {
        const r = await client.get('/api/drivers', { params: { search, status, page: nextPage } });
        rows.push(...r.data.data);
        lastPage = r.data.last_page;
        nextPage++;
      } while (nextPage <= lastPage);
      exportCsv('trafficguard-drivers.csv', [
        { key: 'first_name', label: 'First name' },
        { key: 'last_name', label: 'Last name' },
        { key: 'license_number', label: 'License number' },
        { key: 'phone', label: 'Contact' },
        { key: 'status', label: 'Approval status' },
        { key: 'tickets_count', label: 'Tickets' },
      ], rows);
    } catch (e) {
      setExportError(errorMessage(e));
    } finally {
      setExporting(false);
    }
  }

  const pendingCount = request.data?.pending_count || 0;

  return (
    <>
      <PageHeading
        title="Driver management"
        subtitle="Register, confirm, search and maintain driver records."
        action={<Button to="/drivers/new">+ Add new driver</Button>}
      />

      {pendingCount > 0 && status !== 'pending' && (
        <div
          role="status"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '16px',
          }}
        >
          <span>
            <strong>{pendingCount}</strong> new driver {pendingCount === 1 ? 'account is' : 'accounts are'} waiting for admin confirmation.
          </span>
          <Button variant="secondary" onClick={() => { setStatus('pending'); setPage(1); }}>
            Review pending →
          </Button>
        </div>
      )}

      {actionMessage && <p role="status" className="success">{actionMessage}</p>}

      <Card>
        <div className="filters">
          <div className="search-field">
            <label htmlFor="search">Search drivers</label>
            <input
              id="search"
              type="search"
              maxLength={100}
              placeholder="⌕ Search name or license number"
              value={search}
              onChange={e => { setParams(e.target.value ? { search: e.target.value } : {}); setPage(1); }}
            />
          </div>
          <div>
            <label htmlFor="status">Status</label>
            <select id="status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
              <option value="all">All drivers</option>
              <option value="pending">Pending confirmation {pendingCount > 0 ? `(${pendingCount})` : ''}</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
      </Card>

      <Card
        title="Registered drivers"
        subtitle={request.data ? `${request.data.total} matching profiles` : 'Driver directory'}
        action={
          <Button variant="secondary" disabled={exporting || request.loading || !!request.error} onClick={download}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        }
      >
        {exportError && <p className="error" role="alert">{exportError}</p>}
        <RequestState {...request} />
        {!request.loading && !request.error && (
          <>
            <List
              items={request.data?.data}
              columns={[
                { key: 'name', label: 'Driver name', render: d => <strong>{d.first_name} {d.last_name}</strong> },
                { key: 'license_number', label: 'License number' },
                { key: 'phone', label: 'Contact' },
                { key: 'tickets_count', label: 'Tickets' },
                {
                  key: 'status',
                  label: 'Status',
                  render: d => {
                    if (d.deleted_at) return <Badge tone="amber">Inactive</Badge>;
                    if (d.status === 'pending') return <Badge tone="amber">Pending</Badge>;
                    return <Badge tone="green">Active</Badge>;
                  },
                },
                {
                  key: 'action',
                  label: 'Action',
                  render: d => (
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      {d.status === 'pending' && !d.deleted_at && (
                        <Button
                          onClick={() => handleConfirm(d)}
                          disabled={confirmingId === d.id}
                          style={{ padding: '5px 12px', fontSize: '12px' }}
                        >
                          {confirmingId === d.id ? 'Confirming…' : '✓ Confirm'}
                        </Button>
                      )}
                      <Link to={`/drivers/${d.id}`}>View →</Link>
                    </div>
                  ),
                },
              ]}
            />
            <Pagination
              data={request.data}
              onPage={setPage}
              perPage={perPage}
              onPerPage={(n) => { setPerPage(n); setPage(1); }}
            />
          </>
        )}
      </Card>
    </>
  );
}
