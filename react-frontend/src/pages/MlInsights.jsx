import { useState } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../hooks/useApi';
import client, { errorMessage } from '../api/client';
import Card from '../components/ui/Card';
import Counter from '../components/ui/Counter';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import PageHeading from '../components/ui/PageHeading';
import RequestState from '../components/ui/RequestState';

function riskTone(level) {
  if (level === 'High Risk' || level === 'Urgent SMS') return 'red';
  if (level === 'Medium Risk' || level === 'Follow-up') return 'amber';
  return 'green';
}

function riskColor(score) {
  if (score >= 68) return '#dc2626';
  if (score >= 38) return '#d97706';
  return '#059669';
}

export default function MlInsights() {
  const req = useApi('/api/ml/insights');
  const data = req.data?.data;

  const [sendingId, setSendingId] = useState(null);
  const [smsFeedback, setSmsFeedback] = useState('');
  const [smsError, setSmsError] = useState('');

  async function handleSendPrioritySms(item) {
    if (!item.notification_id) return;
    setSendingId(item.notification_id);
    setSmsFeedback('');
    setSmsError('');
    try {
      const res = await client.post(`/api/notifications/${item.notification_id}/send`, {
        recipient: item.phone,
      });
      setSmsFeedback(res.data?.message || `Priority SMS sent to ${item.phone}.`);
      req.retry();
    } catch (e) {
      setSmsError(errorMessage(e));
    } finally {
      setSendingId(null);
    }
  }

  const forecastDays = data?.forecast?.days || [];
  const maxPred = Math.max(1, ...forecastDays.map(d => d.predicted_tickets || 0));

  return (
    <>
      <PageHeading
        title="AI & ML Insights"
        subtitle="Machine Learning predictions for repeat-offender risk, Bongabong traffic hotspots, 7-day violation forecasting, and smart SMS payment prioritization."
        action={
          <Button variant="secondary" onClick={req.retry} disabled={req.loading}>
            ↻ Retrain & Refresh Models
          </Button>
        }
      />

      <RequestState {...req} />

      {smsFeedback && <p role="status" className="success">{smsFeedback}</p>}
      {smsError && <p role="alert" className="error">{smsError}</p>}

      {data && (
        <>
          {/* Summary KPIs */}
          <div className="stats">
            <Counter
              label="High-Risk Drivers"
              value={data.summary?.high_risk_drivers ?? 0}
              detail={`${data.summary?.medium_risk_drivers ?? 0} medium · ${data.summary?.low_risk_drivers ?? 0} low risk`}
              icon="⚠"
            />
            <Counter
              label="Next 7-Day Forecast"
              value={data.summary?.predicted_next_7_days_total ?? 0}
              detail={`Trend: ${data.summary?.trend_direction || 'Stable'}`}
              icon="📈"
            />
            <Counter
              label="Urgent SMS Defaults"
              value={data.summary?.urgent_sms_count ?? 0}
              detail="High unpaid default risk"
              icon="✉"
            />
            <Counter
              label="Records Trained On"
              value={data.summary?.total_tickets_analyzed ?? 0}
              detail={`${data.summary?.total_drivers_analyzed ?? 0} driver profiles`}
              icon="🧠"
            />
          </div>

          {/* Active ML Models Overview */}
          <Card
            title="Active Machine Learning Models"
            subtitle="Live predictive models calibrated directly against TrafficGuard’s Bongabong TMO MySQL records."
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', padding: '18px 22px' }}>
              {(data.models || []).map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '14px 16px',
                    background: '#f8fafc',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a', marginBottom: '4px' }}>
                    {m.name}
                  </div>
                  <div style={{ fontSize: '12px', color: '#1b4fd8', fontWeight: 600, marginBottom: '8px' }}>
                    {m.algorithm}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginBottom: '8px' }}>
                    <strong>Training Samples:</strong> {m.samples}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {(m.features || []).map((f, fi) => (
                      <span
                        key={fi}
                        style={{
                          fontSize: '11px',
                          background: '#e0f2fe',
                          color: '#0369a1',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontWeight: 600,
                        }}
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* 7-Day Violation Volume Forecast + Hotspots */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px', marginBottom: '20px' }}>
            <Card
              title="7-Day Violation Volume Forecast"
              subtitle={`OLS Linear Regression (slope: ${data.forecast?.slope ?? 0}, 14-day avg: ${data.forecast?.historical_14d_avg ?? 0}/day)`}
              action={<Badge tone={data.forecast?.trend_direction === 'Increasing' ? 'amber' : 'green'}>{data.forecast?.trend_direction || 'Stable'}</Badge>}
            >
              <div style={{ padding: '20px 22px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', height: '175px', paddingTop: '14px' }}>
                  {forecastDays.map(d => {
                    const pct = Math.max(16, Math.round((d.predicted_tickets / maxPred) * 100));
                    return (
                      <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#1e3a8a', marginBottom: '4px' }}>
                          {d.predicted_tickets}
                        </span>
                        <div
                          style={{
                            width: '100%',
                            maxWidth: '42px',
                            height: `${pct}%`,
                            background: 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)',
                            borderRadius: '6px 6px 2px 2px',
                          }}
                          title={`${d.label}: ${d.predicted_tickets} predicted tickets (${d.confidence}% confidence)`}
                        />
                        <span style={{ fontSize: '10.5px', color: '#64748b', marginTop: '6px', textAlign: 'center', lineHeight: 1.2 }}>
                          {d.label.split(',')[0]}
                          <br />
                          {d.label.split(',')[1]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>

            <Card
              title="Bongabong Hotspots & Patrol Recommendations"
              subtitle="AI-clustered high-risk road zones and recommended TMO enforcer deployment."
            >
              <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {(data.hotspots || []).length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>No location data yet. Issue tickets to train hotspot detection.</p>
                ) : (
                  data.hotspots.map((h, idx) => (
                    <div
                      key={idx}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px 14px',
                        background: idx === 0 ? '#eff6ff' : '#ffffff',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>📍 {h.location}</strong>
                        <Badge tone={h.hotspot_index >= 75 ? 'red' : 'amber'}>
                          Risk Index {h.hotspot_index}/100
                        </Badge>
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569', marginBottom: '6px' }}>
                        <strong>{h.ticket_count} ticket(s)</strong> · Top violation: <strong>{h.top_violation}</strong> · Peak: {h.peak_window}
                      </div>
                      <div style={{ fontSize: '12px', color: '#1e40af', background: '#dbeafe', padding: '6px 10px', borderRadius: '6px', fontWeight: 500 }}>
                        🤖 {h.recommendation}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Driver Repeat-Offender Risk Prediction Leaderboard */}
          <Card
            title="Driver Repeat-Offender Risk Prediction (Logistic Regression)"
            subtitle="Ranked probability (0–100%) that a driver will commit another traffic violation within the next 30 days."
          >
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Driver</th>
                    <th>Citations</th>
                    <th>ML Risk Score</th>
                    <th>Risk Level</th>
                    <th>Explainable AI Factors</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.driver_risks || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '24px' }}>No drivers analyzed yet.</td>
                    </tr>
                  ) : (
                    data.driver_risks.map(d => (
                      <tr key={d.driver_id}>
                        <td>
                          <Link to={`/drivers/${d.driver_id}`} style={{ fontWeight: 700 }}>
                            {d.driver_name}
                          </Link>
                          <div className="muted" style={{ fontSize: '11.5px' }}>{d.license_number} · {d.phone}</div>
                        </td>
                        <td>
                          <strong>{d.total_tickets}</strong> total
                          <div className="muted" style={{ fontSize: '11.5px' }}>
                            {d.unpaid_tickets} unpaid · ₱{Number(d.total_fines || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                          </div>
                        </td>
                        <td style={{ minWidth: '140px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ color: riskColor(d.risk_score), minWidth: '38px' }}>{d.risk_score}%</strong>
                            <div style={{ flex: 1, height: '8px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                              <div
                                style={{
                                  width: `${d.risk_score}%`,
                                  height: '100%',
                                  background: riskColor(d.risk_score),
                                  borderRadius: '999px',
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>
                          <Badge tone={riskTone(d.risk_level)}>{d.risk_level}</Badge>
                        </td>
                        <td>
                          <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: '#475569', lineHeight: 1.45 }}>
                            {(d.factors || []).map((f, fi) => (
                              <li key={fi}>{f}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Smart SMS Priority Queue (Payment Default Predictor) */}
          <Card
            title="Smart SMS Priority Queue (Predicted Payment Default Risk)"
            subtitle="Unpaid citations ranked by ML-predicted risk of missing the 5-working-day Bongabong Treasurer’s Office deadline."
          >
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ticket & Driver</th>
                    <th>Amount & Due Date</th>
                    <th>Default Risk</th>
                    <th>Priority</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.sms_priority || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '24px' }}>All tickets are settled! No unpaid default risks.</td>
                    </tr>
                  ) : (
                    data.sms_priority.map(item => (
                      <tr key={item.ticket_id}>
                        <td>
                          <Link to={`/tickets?search=${encodeURIComponent(item.ticket_number)}`} style={{ fontWeight: 700 }}>
                            {item.ticket_number}
                          </Link>
                          <div style={{ fontSize: '12.5px', fontWeight: 600 }}>{item.driver_name}</div>
                          <div className="muted" style={{ fontSize: '11.5px' }}>📱 {item.phone}</div>
                        </td>
                        <td>
                          <strong style={{ color: '#1b4fd8' }}>
                            ₱{Number(item.fine_amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                          </strong>
                          <div className="muted" style={{ fontSize: '11.5px' }}>
                            Due: {item.due_date} ({item.days_remaining >= 0 ? `${item.days_remaining}d left` : `${Math.abs(item.days_remaining)}d overdue`})
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: riskColor(item.default_probability) }}>
                            {item.default_probability}%
                          </strong>
                        </td>
                        <td>
                          <Badge tone={riskTone(item.priority)}>{item.priority}</Badge>
                        </td>
                        <td>
                          {item.notification_id ? (
                            <Button
                              disabled={sendingId === item.notification_id}
                              onClick={() => handleSendPrioritySms(item)}
                              style={{ padding: '6px 12px', fontSize: '12px' }}
                            >
                              {sendingId === item.notification_id ? 'Sending…' : '✉ Send Priority SMS'}
                            </Button>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
