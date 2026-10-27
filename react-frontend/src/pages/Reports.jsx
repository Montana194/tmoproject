import { useState } from 'react';
import useApi from '../hooks/useApi';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import List from '../components/ui/List';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';
import { exportCsv } from '../api/download';

export default function Reports() {
  const today = new Date().toLocaleDateString('en-CA');
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const request = useApi('/api/reports', { from, to });
  const report = request.data?.data;
  const columns = [
    { key: 'violation', label: 'Violation Category' },
    { key: 'total', label: 'Total Citations Issued' },
  ];

  return (
    <>
      <PageHeading
        title="Reports & Enforcement Analytics"
        subtitle="Summarize citations, fine revenues, and violation frequency across custom date ranges."
      />
      <Card>
        <div className="filters">
          <div>
            <label htmlFor="report-from">Start Date (From)</label>
            <input
              id="report-from"
              type="date"
              value={from}
              onChange={e => setFrom(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="report-to">End Date (To)</label>
            <input
              id="report-to"
              type="date"
              min={from}
              value={to}
              onChange={e => setTo(e.target.value)}
            />
          </div>
          <Button
            disabled={request.loading || !!request.error || !report}
            onClick={() =>
              exportCsv(`trafficguard-report-${from}-to-${to}.csv`, columns, report.by_violation)
            }
          >
            Export Summary to CSV
          </Button>
        </div>
      </Card>
      <RequestState {...request} />
      {!request.loading && !request.error && report && (
        <>
          <div className="stats three">
            <Counter label="Citations in Selected Period" value={report.total_tickets} />
            <Counter
              label="Total Assessed Fines (Net)"
              value={`₱${Number(report.total_fines).toLocaleString('en-PH', {
                minimumFractionDigits: 2,
              })}`}
            />
          </div>
          <Card title="Violations Breakdown by Category">
            <List
              items={report.by_violation}
              rowKey="violation"
              columns={columns}
              empty="No traffic citations recorded within this date range."
            />
          </Card>
        </>
      )}
    </>
  );
}
