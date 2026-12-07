import React from 'react';
import { Activity, Search, Ticket, ShieldAlert } from 'lucide-react';

export default function AnalyticsGraphView({ metrics = {} }) {
  const daily = metrics.daily_activity || [];
  const resCounts = metrics.reservation_status_counts || {};
  const topSearches = metrics.top_searches || [];
  const unmetQueries = metrics.unmet_queries || [];

  const maxDailyVal = Math.max(
    1,
    ...daily.map(d => Math.max(d.searches || 0, d.reservations || 0))
  );

  const statusBars = [
    { label: 'Confirmed', count: resCounts.confirmed || 0, color: '#0f766e' },
    { label: 'Collected', count: resCounts.collected || 0, color: '#059669' },
    { label: 'Pending', count: resCounts.pending || 0, color: '#0284c7' },
    { label: 'Expired', count: resCounts.expired || 0, color: '#d97706' },
    { label: 'Cancelled', count: resCounts.cancelled || 0, color: '#64748b' },
    { label: 'Rejected', count: resCounts.rejected || 0, color: '#dc2626' }
  ];

  const totalRes = Math.max(1, metrics.total_reservations || 0);

  return (
    <div data-testid="live-analytics-view" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Live Inventory Quality Breakdown */}
      <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 800, color: '#0f172a', marginBottom: '12px' }}>
          <Activity size={18} color="#0f766e" />
          <span>Live Inventory Freshness Distribution (from verified timestamps)</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
          <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '12px', padding: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#065f46' }}>Fresh (&lt;24h)</div>
            <div style={{ fontSize: '24px', fontWeight: 900, color: '#047857' }}>{metrics.fresh_24h_count ?? 0}</div>
          </div>
          <div style={{ background: '#fefce8', border: '1px solid #fde047', borderRadius: '12px', padding: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#854d0e' }}>Aging (24–48h)</div>
            <div style={{ fontSize: '24px', fontWeight: 900, color: '#a16207' }}>{metrics.aging_count ?? 0}</div>
          </div>
          <div style={{ background: '#fff7ed', border: '1px solid #fdba74', borderRadius: '12px', padding: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#9a3412' }}>Stale (&gt;48h)</div>
            <div style={{ fontSize: '24px', fontWeight: 900, color: '#c2410c' }}>{metrics.stale_count ?? 0}</div>
          </div>
          <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '12px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>Unverified Import</div>
            <div style={{ fontSize: '24px', fontWeight: 900, color: '#475569' }}>{metrics.unverified_count ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Live 7-Day SearchEvent & Reservation Bar Chart */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '18px' }}>
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Search size={16} color="#0284c7" /> Live 7-Day Search &amp; Reservation Volume
          </h3>
          <p style={{ fontSize: '12px', color: '#475569', marginBottom: '16px' }}>
            Computed directly from SearchEvent and Reservation documents (Asia/Kolkata).
          </p>

          {daily.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '13px', padding: '20px', textAlign: 'center' }}>No telemetry recorded yet.</div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px', height: '160px', paddingTop: '12px', borderBottom: '1px solid #e2e8f0' }}>
              {daily.map((d) => {
                const sPct = Math.round(((d.searches || 0) / maxDailyVal) * 100);
                const rPct = Math.round(((d.reservations || 0) / maxDailyVal) * 100);
                return (
                  <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '120px', width: '100%', justifyContent: 'center' }}>
                      <div
                        title={`${d.date}: ${d.searches} searches`}
                        style={{ width: '12px', height: `${Math.max(4, sPct)}%`, background: '#0284c7', borderRadius: '4px 4px 0 0' }}
                      />
                      <div
                        title={`${d.date}: ${d.reservations} holds`}
                        style={{ width: '12px', height: `${Math.max(4, rPct)}%`, background: '#059669', borderRadius: '4px 4px 0 0' }}
                      />
                    </div>
                    <div style={{ fontSize: '10px', color: '#475569', fontWeight: 600 }}>{d.date.slice(5)}</div>
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ display: 'flex', gap: '16px', fontSize: '11px', color: '#475569', marginTop: '10px', fontWeight: 700 }}>
            <span><span style={{ display: 'inline-block', width: '10px', height: '10px', background: '#0284c7', borderRadius: '2px' }} /> Searches</span>
            <span><span style={{ display: 'inline-block', width: '10px', height: '10px', background: '#059669', borderRadius: '2px' }} /> Reservations</span>
          </div>
        </div>

        {/* Live Reservation Outcome Funnel */}
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Ticket size={16} color="#0f766e" /> Live Reservation Outcome Breakdown ({metrics.total_reservations || 0} total)
          </h3>
          <p style={{ fontSize: '12px', color: '#475569', marginBottom: '14px' }}>
            Actual state counts across active and completed holds.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {statusBars.map(bar => (
              <div key={bar.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700, marginBottom: '2px' }}>
                  <span>{bar.label}</span>
                  <span>{bar.count}</span>
                </div>
                <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.round((bar.count / totalRes) * 100)}%`, height: '100%', background: bar.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Top Queries & Unmet Intents */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '18px' }}>
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px' }}>Top Medicine Queries (SearchEvent)</h3>
          {topSearches.length === 0 ? (
            <p style={{ fontSize: '12px', color: '#64748b' }}>No medicine queries logged yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {topSearches.map(s => (
                <li key={s.query} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '6px 10px', background: '#f8fafc', borderRadius: '8px' }}>
                  <strong>{s.query}</strong>
                  <span style={{ color: '#475569' }}>{s.count} search(es) • ~{s.avg_results} results</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldAlert size={15} color="#d97706" /> Unmet &amp; Symptom Intent Queries
          </h3>
          {unmetQueries.length === 0 ? (
            <p style={{ fontSize: '12px', color: '#64748b' }}>No unmet or symptom queries logged yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {unmetQueries.map(u => (
                <li key={u.query} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '6px 10px', background: '#fffbeb', borderRadius: '8px' }}>
                  <span><strong>{u.query}</strong> {u.is_symptom ? '(Symptom)' : '(Zero results)'}</span>
                  <span style={{ color: '#92400e', fontWeight: 700 }}>{u.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
