import React, { useState, useEffect } from 'react';
import { RefreshCw, ShieldAlert, Check, Ban } from 'lucide-react';
import { apiClient } from '../../services/api';

export default function AdminServicesTab() {
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState([]);
  const [facilityServices, setFacilityServices] = useState([]);
  const [reports, setReports] = useState(null);
  const [notice, setNotice] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editDesc, setEditDesc] = useState('');
  const [editPrep, setEditPrep] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [admRes, repRes] = await Promise.all([
        apiClient.getAdminDiagnosticServices(),
        apiClient.getAdminServiceReports()
      ]);
      setServices(admRes.services || []);
      setFacilityServices(admRes.facilityServices || []);
      setReports(repRes);
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Unable to load diagnostic service governance.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveCatalogEdit = async (e) => {
    e.preventDefault();
    if (!editingId) return;
    try {
      await apiClient.updateAdminDiagnosticService(editingId, {
        shortDescription: editDesc,
        preparation: editPrep
      });
      setEditingId(null);
      setNotice({ ok: true, text: 'Updated master diagnostic service entry.' });
      await loadAll();
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Update failed.' });
    }
  };

  const handleModerate = async (fsId, status) => {
    try {
      await apiClient.moderateFacilityService(fsId, status, `Moderated via Admin portal: ${status}`);
      setNotice({ ok: true, text: `Facility service record marked ${status}.` });
      await loadAll();
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Moderation failed.' });
    }
  };

  if (loading) return <div style={{ padding: '16px', color: '#475569' }}>Loading diagnostic governance...</div>;

  return (
    <div data-testid="admin-services-tab" style={{ display: 'grid', gap: '16px' }}>
      {notice && (
        <div role="status" style={{ padding: '10px 14px', borderRadius: '10px', fontSize: '13px', fontWeight: 700, background: notice.ok ? '#ecfdf5' : '#fef2f2', color: notice.ok ? '#065f46' : '#991b1b' }}>
          {notice.text}
        </div>
      )}

      {reports?.summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
          <div className="card-surface" style={{ padding: '14px' }}>
            <div style={{ fontSize: '12px', color: '#475569', fontWeight: 700 }}>Master Services</div>
            <div style={{ fontSize: '22px', fontWeight: 900 }}>{reports.summary.totalCatalogServices}</div>
          </div>
          <div className="card-surface" style={{ padding: '14px' }}>
            <div style={{ fontSize: '12px', color: '#475569', fontWeight: 700 }}>Facility Links</div>
            <div style={{ fontSize: '22px', fontWeight: 900 }}>{reports.summary.totalFacilityServiceLinks}</div>
          </div>
          <div className="card-surface" style={{ padding: '14px' }}>
            <div style={{ fontSize: '12px', color: '#92400e', fontWeight: 700 }}>Stale (&gt;48h)</div>
            <div style={{ fontSize: '22px', fontWeight: 900, color: '#b45309' }}>{reports.summary.staleCount}</div>
          </div>
          <div className="card-surface" style={{ padding: '14px' }}>
            <div style={{ fontSize: '12px', color: '#991b1b', fontWeight: 700 }}>Unverified / Suspended</div>
            <div style={{ fontSize: '22px', fontWeight: 900, color: '#b91c1c' }}>
              {reports.summary.unverifiedCount} / {reports.summary.suspendedCount}
            </div>
          </div>
        </div>
      )}

      {/* Curated 14-Service Master Catalog */}
      <div className="card-surface" style={{ padding: '18px', display: 'grid', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 800 }}>Master Diagnostic Catalogue ({services.length})</h2>
          <button type="button" onClick={loadAll} className="btn-secondary" style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {editingId && (
          <form onSubmit={handleSaveCatalogEdit} style={{ padding: '12px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #cbd5e1', display: 'grid', gap: '8px' }}>
            <strong style={{ fontSize: '13px' }}>Editing service: {editingId}</strong>
            <input type="text" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Short description" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <textarea rows={2} value={editPrep} onChange={(e) => setEditPrep(e.target.value)} placeholder="Preparation instructions" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="btn-primary" style={{ minHeight: '36px', fontSize: '12px' }}>Save Catalogue Entry</button>
              <button type="button" onClick={() => setEditingId(null)} className="btn-secondary" style={{ minHeight: '36px', fontSize: '12px' }}>Cancel</button>
            </div>
          </form>
        )}

        <div style={{ display: 'grid', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
          {services.map((srv) => (
            <div key={srv.id} style={{ padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '13px' }}>
                <strong>{srv.name}</strong> <span className="pill pill-teal">{srv.category}</span>
                <div style={{ fontSize: '12px', color: '#475569' }}>{srv.shortDescription}</div>
              </div>
              <button
                type="button"
                onClick={() => { setEditingId(srv.id); setEditDesc(srv.shortDescription || ''); setEditPrep(srv.preparation || ''); }}
                className="btn-secondary"
                style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Facility-Service Relationships & Moderation */}
      <div className="card-surface" style={{ padding: '18px', display: 'grid', gap: '10px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <ShieldAlert size={16} color="#b45309" /> Facility-Service Pricing &amp; Freshness Moderation ({facilityServices.length})
        </h2>
        <div style={{ display: 'grid', gap: '8px', maxHeight: '320px', overflowY: 'auto' }}>
          {facilityServices.map((row) => (
            <div key={row.id} style={{ padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: '8px', background: row.isStale ? '#fffbeb' : '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '12px' }}>
                <strong style={{ fontSize: '13px', color: '#0f172a' }}>{row.facility?.name || row.facilityId} — {row.serviceName}</strong><br />
                <span>Status: <strong>{row.availabilityStatus}</strong> · Price: <strong>{row.priceDisplay}</strong> · {row.freshnessLabel} · Verification: {row.verificationStatus}</span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {row.verificationStatus !== 'verified' && (
                  <button type="button" onClick={() => handleModerate(row.id, 'verified')} className="btn-secondary" style={{ minHeight: '32px', padding: '4px 8px', fontSize: '12px' }}>
                    <Check size={12} /> Approve
                  </button>
                )}
                {row.verificationStatus !== 'suspended' && (
                  <button type="button" onClick={() => handleModerate(row.id, 'suspended')} className="btn-secondary" style={{ minHeight: '32px', padding: '4px 8px', fontSize: '12px', color: '#b91c1c' }}>
                    <Ban size={12} /> Suspend
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Diagnostic Audit Logs */}
      {reports?.auditLogs?.length > 0 && (
        <div className="card-surface" style={{ padding: '18px', display: 'grid', gap: '8px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 800 }}>Diagnostic Service Audit Logs ({reports.auditLogs.length})</h2>
          {reports.auditLogs.slice(0, 12).map((l, i) => (
            <div key={i} style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: '8px', fontSize: '12px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
              <span><strong style={{ color: '#0284c7' }}>{l.action}</strong> · {l.target_id}</span>
              <span style={{ color: '#475569' }}>{new Date(l.timestamp || l.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

