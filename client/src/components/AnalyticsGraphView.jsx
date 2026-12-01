import React from 'react';
import {
  Activity, ShieldCheck, Building2, Ticket, Pill, CheckCircle2, AlertTriangle
} from 'lucide-react';

export default function AnalyticsGraphView({ metrics = {}, facilities = [] }) {
  const totalFacs = metrics.total_facilities || 0;
  const verifiedFacs = metrics.verified_facilities || 0;
  const pendingFacs = metrics.pending_facilities || 0;
  const freshnessPct = totalFacs > 0 ? (metrics.freshness_24h_percent ?? 0) : 0;
  const trustRate = (metrics.total_feedback_count || 0) > 0 ? (metrics.availability_trust_rate ?? 0) : null;
  const totalInv = metrics.total_inventory_items || 0;
  const totalReservations = metrics.total_reservations || 0;
  const collectedReservations = metrics.collected_reservations || 0;

  // Compute live facility breakdown from actual registered MongoDB records
  const typeCounts = facilities.reduce((acc, f) => {
    const key = f.type || 'other';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const categories = [
    { label: 'Government Hospitals', count: typeCounts.govt_hospital || 0, color: '#0284c7' },
    { label: 'PHC / CHC Dispensaries', count: typeCounts.phc || 0, color: '#0f766e' },
    { label: 'Jan Aushadhi Kendras', count: typeCounts.jan_aushadhi || 0, color: '#7c3aed' },
    { label: 'Retail Pharmacies', count: typeCounts.private_pharmacy || 0, color: '#059669' },
    { label: 'Diagnostic & Lab Centers', count: typeCounts.diagnostic_center || 0, color: '#d97706' }
  ];

  const circumference = 251.2;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Live Observatory Header */}
      <div style={{
        background: '#0f172a',
        color: '#ffffff',
        borderRadius: '16px',
        padding: '22px 24px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#5eead4', fontWeight: 700, textTransform: 'uppercase' }}>
            <Activity size={15} /> Live MongoDB Telemetry
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>
            Real-Time Platform Operations Summary
          </h2>
          <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '2px' }}>
            All counts below reflect live records in MongoDB — zero placeholder or simulated numbers.
          </p>
        </div>
      </div>

      {/* Live Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        {/* Card 1: Freshness */}
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ position: 'relative', width: '76px', height: '76px', flexShrink: 0 }}>
            <svg viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)', width: '100%', height: '100%' }}>
              <circle cx="50" cy="50" r="40" stroke="#f1f5f9" strokeWidth="12" fill="none" />
              <circle
                cx="50" cy="50" r="40"
                stroke="#10b981" strokeWidth="12" fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - freshnessPct / 100)}
                strokeLinecap="round"
              />
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
              {freshnessPct}%
            </div>
          </div>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b' }}>24h Stock Freshness</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
              {totalInv} Inventory Entries
            </div>
          </div>
        </div>

        {/* Card 2: Reservations */}
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, color: '#64748b' }}>
            <Ticket size={15} color="#0f766e" /> Hold Passes Issued
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            {totalReservations}
          </div>
          <div style={{ fontSize: '12px', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
            {collectedReservations} Dispensed / Collected
          </div>
        </div>

        {/* Card 3: Trust Rate */}
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, color: '#64748b' }}>
            <ShieldCheck size={15} color="#0284c7" /> Community Trust Rate
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            {trustRate !== null ? `${trustRate}%` : 'No Feedback Yet'}
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
            From {metrics.total_feedback_count || 0} citizen verifications
          </div>
        </div>

        {/* Card 4: Catalog */}
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, color: '#64748b' }}>
            <Pill size={15} color="#7c3aed" /> Facilities &amp; Catalog
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
            {verifiedFacs} <span style={{ fontSize: '13px', fontWeight: 500, color: '#64748b' }}>verified ({pendingFacs} pending)</span>
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
            {metrics.total_medicines || 0} medicines in reference catalog
          </div>
        </div>
      </div>

      {/* Live Facility Category Distribution */}
      <div style={{ background: '#ffffff', borderRadius: '16px', padding: '22px', border: '1px solid #e2e8f0' }}>
        <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
          Registered Facilities by Category
        </h3>
        <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '16px' }}>
          Breakdown of live registered pharmacies, hospitals, PHCs, and labs.
        </p>

        {facilities.length === 0 ? (
          <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '10px', fontSize: '13px', color: '#64748b', textAlign: 'center' }}>
            No facilities registered yet. Register a pharmacy or hospital to populate live analytics.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {categories.map((cat, idx) => {
              const pct = facilities.length > 0 ? Math.round((cat.count / facilities.length) * 100) : 0;
              return (
                <div key={idx}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>{cat.label}</span>
                    <span style={{ fontWeight: 700, color: cat.color }}>{cat.count} ({pct}%)</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: cat.color, borderRadius: '4px' }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
