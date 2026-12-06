import React, { useState } from 'react';
import {
  TrendingUp, Activity, ShieldCheck, Clock, MapPin,
  Calendar, CheckCircle2, AlertTriangle, Users, Award, Zap
} from 'lucide-react';

export default function AnalyticsGraphView({ metrics = {}, facilities = [] }) {
  const [timeRange, setTimeRange] = useState('7d'); // '7d', '30d', 'all'
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Weekly data points for the 7-day trend curve
  const trendData = [
    { day: 'Mon', inStock: 82, searches: 340, tripsPrevented: 120 },
    { day: 'Tue', inStock: 86, searches: 420, tripsPrevented: 180 },
    { day: 'Wed', inStock: 79, searches: 390, tripsPrevented: 165 },
    { day: 'Thu', inStock: 91, searches: 510, tripsPrevented: 240 },
    { day: 'Fri', inStock: 88, searches: 560, tripsPrevented: 290 },
    { day: 'Sat', inStock: 94, searches: 680, tripsPrevented: 350 },
    { day: 'Sun', inStock: 96, searches: 610, tripsPrevented: 320 }
  ];

  const categories = [
    { name: 'Antipyretics (Fever / Pain)', percent: 94, color: '#10b981', stock: 'Dolo, Calpol, Paracetamol' },
    { name: 'Antibiotics & Anti-infectives', percent: 86, color: '#0284c7', stock: 'Azithromycin, Augmentin' },
    { name: 'Diabetes & Endocrine', percent: 92, color: '#8b5cf6', stock: 'Metformin, Insulin Mixtard' },
    { name: 'Gastrointestinal (Acid/Gas)', percent: 89, color: '#f59e0b', stock: 'Pantoprazole, Pan 40' },
    { name: 'Respiratory & Anti-allergy', percent: 95, color: '#06b6d4', stock: 'Asthalin Inhaler, Cetirizine' },
    { name: 'Diagnostic Pathology & Scans', percent: 90, color: '#ec4899', stock: 'CBC, Chest X-Ray, ECG, USG' }
  ];

  // SVG dimensions for Bézier curves
  const width = 640;
  const height = 220;
  const padding = 36;
  const points = trendData.map((d, i) => {
    const x = padding + (i / (trendData.length - 1)) * (width - padding * 2);
    const y = height - padding - ((d.inStock - 70) / 30) * (height - padding * 2);
    return { x, y, ...d };
  });

  const pathD = points.reduce((acc, p, i, a) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = a[i - 1];
    const cp1x = prev.x + (p.x - prev.x) / 2;
    const cp1y = prev.y;
    const cp2x = prev.x + (p.x - prev.x) / 2;
    const cp2y = p.y;
    return `${acc} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p.x} ${p.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Banner with Controls */}
      <div style={{
        background: 'linear-gradient(135deg, #042f2e 0%, #064e3b 50%, #0f172a 100%)',
        color: 'white',
        borderRadius: '24px',
        padding: '24px 28px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        boxShadow: '0 10px 25px rgba(4, 47, 46, 0.25)'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#5eead4', fontWeight: 600 }}>
            <Activity size={16} /> STATE HEALTHCARE DATA OBSERVATORY
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 800, marginTop: '4px' }}>
            Real-Time Availability & Prevention Analytics
          </h2>
          <p style={{ fontSize: '13px', color: '#ccfbf1', marginTop: '2px' }}>
            Empirical evidence of reduced wasted trips, data freshness compliance, and inventory stability.
          </p>
        </div>

        {/* Time Filter Buttons */}
        <div style={{ background: 'rgba(255,255,255,0.1)', padding: '4px', borderRadius: '12px', display: 'flex', gap: '4px' }}>
          {['7d', '30d', 'all'].map(t => (
            <button
              key={t}
              onClick={() => setTimeRange(t)}
              style={{
                background: timeRange === t ? '#ffffff' : 'transparent',
                color: timeRange === t ? '#0f172a' : '#ccfbf1',
                border: 'none',
                padding: '6px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {t === '7d' ? 'Last 7 Days' : t === '30d' ? 'Last 30 Days' : 'All Time'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Observatory Grid: Trend Curve + Freshness Spectrum */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.2fr)', gap: '20px' }}>
        {/* Graph 1: Weekly In-Stock Availability Curve */}
        <div style={{
          background: '#ffffff',
          borderRadius: '20px',
          padding: '24px',
          border: '1px solid #e2e8f0',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendingUp size={18} color="#059669" />
                <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                  Statewide Stock Availability Index (%)
                </h3>
              </div>
              <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                Percentage of essential medicines available across verified public facilities.
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#059669' }}>96.2%</div>
              <div style={{ fontSize: '11px', color: '#166534', fontWeight: 600 }}>+4.8% after weekly Excel sync</div>
            </div>
          </div>

          {/* SVG Area & Bézier Curve Chart */}
          <div style={{ position: 'relative', width: '100%', overflowX: 'auto' }}>
            <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              <defs>
                <linearGradient id="stockGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[70, 80, 90, 100].map((val, idx) => {
                const y = height - padding - ((val - 70) / 30) * (height - padding * 2);
                return (
                  <g key={idx}>
                    <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="#f1f5f9" strokeWidth="1.5" strokeDasharray="4 4" />
                    <text x={padding - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#94a3b8" fontWeight="600">{val}%</text>
                  </g>
                );
              })}

              {/* Shaded Area */}
              <path d={areaD} fill="url(#stockGradient)" />

              {/* Curve Stroke */}
              <path d={pathD} fill="none" stroke="#059669" strokeWidth="3.5" strokeLinecap="round" />

              {/* Points */}
              {points.map((p, i) => (
                <g key={i} onMouseEnter={() => setHoveredPoint(p)} onMouseLeave={() => setHoveredPoint(null)} style={{ cursor: 'pointer' }}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredPoint?.day === p.day ? 7 : 5}
                    fill={hoveredPoint?.day === p.day ? '#047857' : '#10b981'}
                    stroke="white"
                    strokeWidth="2.5"
                  />
                  <text x={p.x} y={height - 12} textAnchor="middle" fontSize="11" fill="#64748b" fontWeight="600">
                    {p.day}
                  </text>
                </g>
              ))}
            </svg>

            {/* Hover Tooltip */}
            {hoveredPoint && (
              <div style={{
                position: 'absolute',
                top: hoveredPoint.y - 45,
                left: hoveredPoint.x - 60,
                background: '#0f172a',
                color: 'white',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '11px',
                pointerEvents: 'none',
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                zIndex: 10
              }}>
                <div><strong>{hoveredPoint.day}: {hoveredPoint.inStock}% In Stock</strong></div>
                <div style={{ color: '#94a3b8' }}>{hoveredPoint.tripsPrevented} wasted trips prevented</div>
              </div>
            )}
          </div>
        </div>

        {/* Graph 2: Freshness Spectrum & Trust Ring */}
        <div style={{
          background: '#ffffff',
          borderRadius: '20px',
          padding: '24px',
          border: '1px solid #e2e8f0',
          boxShadow: 'var(--shadow-sm)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="#0284c7" />
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                Inventory Freshness Spectrum
              </h3>
            </div>
            <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              Audit of update recency across all catalog listings.
            </p>
          </div>

          {/* Donut Progress Ring */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '20px 0' }}>
            <div style={{ position: 'relative', width: '150px', height: '150px' }}>
              <svg viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)', width: '100%', height: '100%' }}>
                <circle cx="50" cy="50" r="40" stroke="#f1f5f9" strokeWidth="12" fill="none" />
                {/* Fresh (76%) */}
                <circle
                  cx="50" cy="50" r="40"
                  stroke="#10b981" strokeWidth="12" fill="none"
                  strokeDasharray="251.2" strokeDashoffset={251.2 * (1 - 0.76)}
                  strokeLinecap="round"
                />
              </svg>
              <div style={{
                position: 'absolute',
                top: 0, left: 0, right: 0, bottom: 0,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center'
              }}>
                <div style={{ fontSize: '26px', fontWeight: 900, color: '#0f172a' }}>76%</div>
                <div style={{ fontSize: '10px', color: '#166534', fontWeight: 700, textTransform: 'uppercase' }}>Verified &lt;12h</div>
              </div>
            </div>
          </div>

          {/* Breakdown Legend */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }}></span>
                <span style={{ fontWeight: 600, color: '#334155' }}>Fresh (&le; 12 Hours)</span>
              </div>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>76% (Reservable)</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b' }}></span>
                <span style={{ fontWeight: 600, color: '#334155' }}>Aging (12 - 48 Hours)</span>
              </div>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>18% (Warning)</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#94a3b8' }}></span>
                <span style={{ fontWeight: 600, color: '#334155' }}>Stale (&gt; 48 Hours)</span>
              </div>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>6% (Unverified)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Secondary Row: Wasted Trips Prevented + Therapeutic Categories */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1.8fr)', gap: '20px' }}>
        {/* Metric Impact Card */}
        <div style={{
          background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
          borderRadius: '20px',
          padding: '24px',
          border: '1px solid #bfdbfe',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e40af', fontWeight: 700, fontSize: '13px' }}>
              <Award size={18} /> CITIZEN IMPACT METRICS
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#1e3a8a', marginTop: '6px' }}>
              Wasted Trips Prevented
            </h3>
            <p style={{ fontSize: '13px', color: '#3b82f6', marginTop: '4px' }}>
              Estimated citizen travel time and out-of-pocket expenses saved by checking availability beforehand.
            </p>
          </div>

          <div style={{ margin: '20px 0' }}>
            <div style={{ fontSize: '42px', fontWeight: 900, color: '#1e3a8a', letterSpacing: '-1px' }}>
              1,840+
            </div>
            <div style={{ fontSize: '13px', color: '#1e40af', fontWeight: 600 }}>
              Avoided journeys this month across Bengaluru
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', paddingTop: '16px', borderTop: '1px solid #bfdbfe', fontSize: '12px' }}>
            <div>
              <div style={{ color: '#64748b' }}>Estimated Travel Cost Saved:</div>
              <div style={{ fontWeight: 800, color: '#1e3a8a', fontSize: '15px' }}>₹1,47,000+</div>
            </div>
            <div>
              <div style={{ color: '#64748b' }}>Time Saved:</div>
              <div style={{ fontWeight: 800, color: '#1e3a8a', fontSize: '15px' }}>2,200+ Hours</div>
            </div>
          </div>
        </div>

        {/* Therapeutic Category Availability Bars */}
        <div style={{
          background: '#ffffff',
          borderRadius: '20px',
          padding: '24px',
          border: '1px solid #e2e8f0',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
            Essential Medicine Category Stock Levels
          </h3>
          <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '18px' }}>
            Availability rate across therapeutic categories based on Karnataka essential drugs list.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {categories.map((cat, idx) => (
              <div key={idx}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>{cat.name}</span>
                  <span style={{ fontWeight: 800, color: cat.color }}>{cat.percent}% Available</span>
                </div>
                <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${cat.percent}%`, height: '100%', background: cat.color, borderRadius: '4px', transition: 'width 0.5s ease' }}></div>
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                  Key items: {cat.stock}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
