import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useApi from '../hooks/useApi';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import Badge from '../components/ui/Badge';
import RequestState from '../components/ui/RequestState';
import Pagination from '../components/Pagination';

export default function OfficerDrivers({ selectDriver }) {
  const [search, setSearch] = useState(''), [page, setPage] = useState(1);
  const request = useApi('/api/officer/drivers', { search, page, status: selectDriver ? 'active' : 'all' });
  return (
    <>
      <label htmlFor="mobile-search">Search by name or license number</label>
      <input id="mobile-search" type="search" maxLength={100} value={search} placeholder="⌕  Find a driver" onChange={e => { setSearch(e.target.value); setPage(1); }} />
      <RequestState {...request} />
      {!request.loading && !request.error && (
        <>
          <p className="muted result-count">{request.data?.total || 0} matching records</p>
          {request.data?.data.map(driver => (
            <Card key={driver.id} className="mobile-driver">
              <div className="profile-identity">
                <span className="avatar">{driver.first_name[0]}{driver.last_name[0]}</span>
                <div>
                  <h3>{driver.first_name} {driver.last_name}</h3>
                  <Badge tone={driver.deleted_at ? 'amber' : driver.status === 'pending' ? 'amber' : 'green'}>
                    {driver.deleted_at ? 'Inactive' : driver.status === 'pending' ? 'Pending' : 'Active'}
                  </Badge>
                </div>
              </div>
              <p>License: {driver.license_number}</p>
              <p>Contact: {driver.phone}</p>
              {selectDriver ? (
                <Button onClick={() => selectDriver(driver)}>Select driver →</Button>
              ) : (
                <Button to={`/mobile/drivers/${driver.id}`} variant="secondary">View offense history →</Button>
              )}
            </Card>
          ))}
          <Pagination data={request.data} onPage={setPage} />
        </>
      )}
    </>
  );
}

export function OfficerDriverDetails() {
  const { id } = useParams(), [page, setPage] = useState(1);
  const request = useApi(`/api/officer/drivers/${id}`), history = useApi(`/api/officer/drivers/${id}/tickets`, { page });
  const driver = request.data?.data;
  return (
    <>
      <Link className="back-link" to="/mobile/drivers">← Driver search</Link>
      <RequestState {...request} />
      {!request.loading && driver && (
        <>
          <Card className="mobile-driver">
            <h2>{driver.first_name} {driver.last_name}</h2>
            <Badge tone={driver.deleted_at ? 'amber' : driver.status === 'pending' ? 'amber' : 'green'}>
              {driver.deleted_at ? 'Inactive' : driver.status === 'pending' ? 'Pending' : 'Active'}
            </Badge>
            <p>License: {driver.license_number}</p>
            <p>Contact: {driver.phone}</p>
            <p>{driver.address}</p>
          </Card>
          <h2>Offense summary</h2>
          <div className="stats">
            <Counter label="Total tickets" value={driver.tickets_count} />
            <Counter label="Recorded offenses" value={driver.tickets_count} />
          </div>
          <h2>Complete offense history</h2>
          <RequestState {...history} />
          {!history.loading && !history.error && (
            <>
              {history.data?.data.map(t => (
                <Card key={t.id} className="mobile-driver">
                  <h3>{t.violation}</h3>
                  <p>{t.ticket_number}</p>
                  <p>{new Date(t.issued_at).toLocaleString('en-PH')}</p>
                  <p>{t.location} · {t.officer?.name}</p>
                  <Badge>{t.status}</Badge>
                </Card>
              ))}
              {history.data?.total === 0 && <p>No violations recorded.</p>}
              <Pagination data={history.data} onPage={setPage} />
            </>
          )}
          {!driver.deleted_at && driver.status !== 'pending' && (
            <Button to={`/mobile/issue?driver=${driver.id}`} className="full">Issue ticket for this driver →</Button>
          )}
        </>
      )}
    </>
  );
}
