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
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const search = params.get('search') || '';
  const request = useApi('/api/drivers', { search, status, page });

  async function download() {
    setExporting(true);
    setExportError('');
    try {
      let rows = [],
        nextPage = 1,
        lastPage = 1;
      do {
        const r = await client.get('/api/drivers', { params: { search, status, page: nextPage } });
        rows.push(...r.data.data);
        lastPage = r.data.last_page;
        nextPage++;
      } while (nextPage <= lastPage);
      exportCsv(
        'trafficguard-drivers.csv',
        [
          { key: 'first_name', label: 'First Name' },
          { key: 'last_name', label: 'Last Name' },
          { key: 'license_number', label: 'License Number' },
          { key: 'phone', label: 'Contact Number' },
          { key: 'tickets_count', label: 'Recorded Citations' },
        ],
        rows
      );
    } catch (e) {
      setExportError(errorMessage(e));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Driver Registry"
        subtitle="Search, register, and maintain official driver records and violation histories."
        action={<Button to="/drivers/new">+ Register New Driver</Button>}
      />

      <Card>
        <div className="filters">
          <div className="search-field">
            <label htmlFor="search">Search Driver Records</label>
            <input
              id="search"
              type="search"
              maxLength={100}
              placeholder="Search by driver name or license number..."
              value={search}
              onChange={e => {
                setParams(e.target.value ? { search: e.target.value } : {});
                setPage(1);
              }}
            />
          </div>
          <div>
            <label htmlFor="status">Registration Status</label>
            <select
              id="status"
              value={status}
              onChange={e => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Records (Active & Inactive)</option>
              <option value="active">Active Records Only</option>
              <option value="inactive">Inactive / Suspended</option>
            </select>
          </div>
        </div>
      </Card>

      <Card
        title="Registered Drivers Directory"
        subtitle={
          request.data
            ? `${request.data.total} driver profile(s) found`
            : 'Official Driver Directory'
        }
        action={
          <Button
            variant="secondary"
            disabled={exporting || request.loading || !!request.error}
            onClick={download}
          >
            {exporting ? 'Generating CSV…' : 'Export to CSV'}
          </Button>
        }
      >
        {exportError && (
          <p className="error" role="alert">
            {exportError}
          </p>
        )}
        <RequestState {...request} />
        {!request.loading && !request.error && (
          <>
            <List
              items={request.data?.data}
              empty="No driver records found matching your search criteria."
              columns={[
                {
                  key: 'name',
                  label: 'Driver Name',
                  render: d => (
                    <strong>
                      {d.first_name} {d.last_name}
                    </strong>
                  ),
                },
                { key: 'license_number', label: "Driver's License No." },
                { key: 'phone', label: 'Contact Number' },
                { key: 'tickets_count', label: 'Recorded Citations' },
                {
                  key: 'status',
                  label: 'Status',
                  render: d => (
                    <Badge tone={d.deleted_at ? 'amber' : 'green'}>
                      {d.deleted_at ? 'Inactive' : 'Active'}
                    </Badge>
                  ),
                },
                {
                  key: 'action',
                  label: 'Action',
                  render: d => <Link to={`/drivers/${d.id}`}>View Profile →</Link>,
                },
              ]}
            />
            <Pagination data={request.data} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
