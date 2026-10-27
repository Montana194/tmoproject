import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import { exportCsv } from '../api/download';
import Card from '../components/ui/Card';
import List from '../components/ui/List';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';
export default function Drivers() {
  const [params, setParams] = useSearchParams(), [status, setStatus] = useState('all'), [page, setPage] = useState(1), [exporting, setExporting] = useState(false), [exportError, setExportError] = useState('');
  const search = params.get('search') || '';
  const request = useApi('/api/drivers', { search, status, page });
  async function download() {
    setExporting(true); setExportError('');
    try { let rows = [], nextPage = 1, lastPage = 1; do { const r = await client.get('/api/drivers', { params: { search, status, page: nextPage } }); rows.push(...r.data.data); lastPage = r.data.last_page; nextPage++; } while (nextPage <= lastPage); exportCsv('trafficguard-drivers.csv', [{ key: 'first_name', label: 'First name' }, { key: 'last_name', label: 'Last name' }, { key: 'license_number', label: 'License number' }, { key: 'phone', label: 'Contact' }, { key: 'tickets_count', label: 'Tickets' }], rows); }
    catch (e) { setExportError(errorMessage(e)); } finally { setExporting(false); }
  }
  return <><PageHeading title="Driver management" subtitle="Register, search and maintain driver records." action={<Button to="/drivers/new">+ Add new driver</Button>} /><Card><div className="filters"><div className="search-field"><label htmlFor="search">Search drivers</label><input id="search" type="search" maxLength={100} placeholder="⌕ Search name or license number" value={search} onChange={e => { setParams(e.target.value ? { search: e.target.value } : {}); setPage(1); }} /></div><div><label htmlFor="status">Status</label><select id="status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="all">All drivers</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div></div></Card><Card title="Registered drivers" subtitle={request.data ? `${request.data.total} matching profiles` : 'Driver directory'} action={<Button variant="secondary" disabled={exporting || request.loading || !!request.error} onClick={download}>{exporting ? 'Exporting…' : 'Export CSV'}</Button>}>{exportError && <p className="error" role="alert">{exportError}</p>}<RequestState {...request} />{!request.loading && !request.error && <><List items={request.data?.data} columns={[{ key: 'name', label: 'Driver name', render: d => <strong>{d.first_name} {d.last_name}</strong> }, { key: 'license_number', label: 'License number' }, { key: 'phone', label: 'Contact' }, { key: 'tickets_count', label: 'Tickets' }, { key: 'status', label: 'Status', render: d => <Badge tone={d.deleted_at ? 'amber' : 'green'}>{d.deleted_at ? 'Inactive' : 'Active'}</Badge> }, { key: 'action', label: 'Action', render: d => <Link to={`/drivers/${d.id}`}>View →</Link> }]} /><Pagination data={request.data} onPage={setPage} /></>}</Card></>;
}
