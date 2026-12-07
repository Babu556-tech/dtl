import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import { getTranslatedErrorMessage } from '../utils/errorMessages';
import AnalyticsGraphView from '../components/AnalyticsGraphView';
import {
  ShieldAlert, RefreshCw, BarChart3, ShieldCheck, ChevronDown, ChevronRight
} from 'lucide-react';

export default function AdminView({ user, onUserLogin }) {
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const [metrics, setMetrics] = useState({});
  const [allFacilities, setAllFacilities] = useState([]);
  const [pendingFacilities, setPendingFacilities] = useState([]);
  const [reports, setReports] = useState([]);
  const [staleFacilities, setStaleFacilities] = useState([]);
  const [expandedStaleId, setExpandedStaleId] = useState(null);
  const [drilldownItems, setDrilldownItems] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('analytics'); // 'analytics' | 'verifications' | 'reports' | 'stale' | 'catalog' | 'audit'

  const [newMed, setNewMed] = useState({
    brand_name: '',
    generic_name: '',
    composition: '',
    strength: '',
    form: 'tablet',
    aliasEn: '',
    aliasKn: '',
    aliasHi: ''
  });

  const loadAdminData = async () => {
    try {
      const [mRes, facRes, repRes, staleRes, auditRes] = await Promise.all([
        apiClient.getAdminMetrics().catch(() => ({ metrics: {} })),
        apiClient.getAdminFacilities().catch(() => ({ facilities: [] })),
        apiClient.getAdminReports().catch(() => ({ reports: [] })),
        apiClient.getStaleFacilities().catch(() => ({ stale_facilities: [] })),
        apiClient.getAuditLogs().catch(() => ({ logs: [] }))
      ]);

      setMetrics(mRes.metrics || {});
      const facs = facRes.facilities || [];
      setAllFacilities(facs);
      setPendingFacilities(facs.filter(f => f.status === 'pending'));
      setReports(repRes.reports || []);
      setStaleFacilities(staleRes.stale_facilities || []);
      setAuditLogs(auditRes.logs || []);
    } catch (err) {
      console.error('Error loading admin data:', err);
    }
  };

  useEffect(() => {
    if (user && user.role === 'admin') {
      loadAdminData();
    }
  }, [user]);

  const handleVerifyFacility = async (facId) => {
    try {
      await apiClient.verifyFacility(facId);
      setStatusMessage({ ok: true, text: `Facility ${facId} approved & verified (audit logged).` });
      await loadAdminData();
    } catch (err) {
      setStatusMessage({ ok: false, text: getTranslatedErrorMessage(err) });
    }
  };

  const handleSuspendFacility = async (facId) => {
    try {
      await apiClient.suspendFacility(facId, 'Admin compliance suspension');
      setStatusMessage({ ok: true, text: `Facility ${facId} suspended (audit logged).` });
      await loadAdminData();
    } catch (err) {
      setStatusMessage({ ok: false, text: getTranslatedErrorMessage(err) });
    }
  };

  const handleResolveReport = async (reportId, action) => {
    try {
      await apiClient.resolveReport(reportId, action);
      setStatusMessage({ ok: true, text: `Report marked ${action} & reliability recomputed.` });
      await loadAdminData();
    } catch (err) {
      setStatusMessage({ ok: false, text: getTranslatedErrorMessage(err) });
    }
  };

  const handleToggleStaleDrilldown = async (fac) => {
    if (expandedStaleId === fac.id) {
      setExpandedStaleId(null);
      return;
    }
    setExpandedStaleId(fac.id);
    if (!drilldownItems[fac.id]) {
      try {
        const res = await apiClient.getFacilityStaleInventory(fac.id);
        setDrilldownItems(prev => ({ ...prev, [fac.id]: res.stale_items || fac.stale_medicines || [] }));
      } catch {
        setDrilldownItems(prev => ({ ...prev, [fac.id]: fac.stale_medicines || [] }));
      }
    }
  };

  const handleRunSweep = async () => {
    try {
      const res = await apiClient.triggerSweep();
      setStatusMessage({ ok: true, text: `Hold expiry sweep completed (${res.holds_expired} expired).` });
      await loadAdminData();
    } catch (err) {
      setStatusMessage({ ok: false, text: getTranslatedErrorMessage(err) });
    }
  };

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    try {
      const aliases = [];
      if (newMed.aliasEn) aliases.push({ alias: newMed.aliasEn, language: 'en' });
      if (newMed.aliasKn) aliases.push({ alias: newMed.aliasKn, language: 'kn' });
      if (newMed.aliasHi) aliases.push({ alias: newMed.aliasHi, language: 'hi' });

      await apiClient.addMedicine({
        brand_name: newMed.brand_name,
        generic_name: newMed.generic_name,
        composition: newMed.composition,
        strength: newMed.strength,
        form: newMed.form,
        aliases
      });
      setStatusMessage({ ok: true, text: 'Master medicine added cleanly.' });
      setNewMed({ brand_name: '', generic_name: '', composition: '', strength: '', form: 'tablet', aliasEn: '', aliasKn: '', aliasHi: '' });
      await loadAdminData();
    } catch (err) {
      setStatusMessage({ ok: false, text: getTranslatedErrorMessage(err) });
    }
  };

  const handleAdminLogin = async (e) => {
    if (e) e.preventDefault();
    if (!adminUsername.trim() || !adminPassword) {
      setAuthError('Enter admin username and password');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.login(adminUsername.trim().toLowerCase(), adminPassword, 'admin');
      if (onUserLogin) onUserLogin(res.user);
      await loadAdminData();
    } catch (err) {
      setAuthError(getTranslatedErrorMessage(err));
    } finally {
      setAuthLoading(false);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div style={{ maxWidth: '520px', margin: '48px auto', padding: '0 20px' }}>
        <div style={{ background: '#ffffff', borderRadius: '20px', padding: '32px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
          <ShieldAlert size={36} color="#0284c7" style={{ margin: '0 auto 12px' }} />
          <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>Admin Governance Portal</h1>
          <p style={{ fontSize: '13px', color: '#475569', marginBottom: '20px' }}>
            Sign in with seeded administrator credentials to approve facilities and inspect audit metrics.
          </p>
          {authError && (
            <div role="alert" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '10px', borderRadius: '10px', fontSize: '13px', marginBottom: '14px', textAlign: 'left' }}>
              {authError}
            </div>
          )}
          <form onSubmit={handleAdminLogin} style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label htmlFor="admin-username" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Admin Username</label>
              <input id="admin-username" type="text" autoComplete="username" value={adminUsername} onChange={(e) => setAdminUsername(e.target.value)} style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
            </div>
            <div>
              <label htmlFor="admin-password" style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Admin Password</label>
              <input id="admin-password" type="password" autoComplete="current-password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
            </div>
            <button type="submit" disabled={authLoading} className="btn-primary" style={{ width: '100%', borderRadius: '10px', marginTop: '4px' }}>
              <ShieldCheck size={16} /> <span>{authLoading ? 'Signing in...' : 'Sign In as Admin'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1360px', margin: '0 auto', padding: '18px 16px 40px' }}>
      <div style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: '#ffffff',
        borderRadius: '20px',
        padding: '22px 26px',
        marginBottom: '18px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '14px'
      }}>
        <div>
          <div style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 800 }}>ADMIN GOVERNANCE &amp; QUALITY</div>
          <h1 style={{ fontSize: '23px', fontWeight: 800, marginTop: '2px' }}>Admin Observatory</h1>
          <p style={{ fontSize: '13px', color: '#cbd5e1', marginTop: '2px' }}>
            Verify &amp; suspend facilities, audit inventory quality, and monitor live search &amp; hold metrics.
          </p>
        </div>
        <button type="button" onClick={handleRunSweep} className="btn-primary" style={{ background: '#0284c7', borderRadius: '10px', padding: '10px 16px' }}>
          <RefreshCw size={15} /> Run Expiry Sweep
        </button>
      </div>

      {statusMessage && (
        <div role="status" style={{
          padding: '10px 14px',
          borderRadius: '10px',
          marginBottom: '16px',
          fontSize: '13px',
          fontWeight: 700,
          background: statusMessage.ok ? '#ecfdf5' : '#fef2f2',
          color: statusMessage.ok ? '#065f46' : '#991b1b',
          border: `1px solid ${statusMessage.ok ? '#a7f3d0' : '#fecaca'}`
        }}>
          {statusMessage.text}
        </div>
      )}

      {/* Live KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div style={{ background: '#fff', borderRadius: '14px', padding: '16px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#475569', fontWeight: 700 }}>Verified Facilities</div>
          <div style={{ fontSize: '25px', fontWeight: 900, color: '#0f172a' }}>
            {metrics.verified_facilities || 0} <span style={{ fontSize: '13px', color: '#64748b' }}>/ {metrics.total_facilities || 0}</span>
          </div>
        </div>
        <div style={{ background: '#fff', borderRadius: '14px', padding: '16px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#065f46', fontWeight: 700 }}>Fresh Stock (&lt;24h)</div>
          <div style={{ fontSize: '25px', fontWeight: 900, color: '#059669' }}>{metrics.freshness_24h_percent ?? 0}%</div>
        </div>
        <div style={{ background: '#fff', borderRadius: '14px', padding: '16px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#0369a1', fontWeight: 700 }}>Patient Availability Rate</div>
          <div style={{ fontSize: '25px', fontWeight: 900, color: '#0284c7' }}>
            {metrics.availability_trust_rate !== null && metrics.availability_trust_rate !== undefined ? `${metrics.availability_trust_rate}%` : 'No data'}
            <span style={{ fontSize: '12px', color: '#64748b', marginLeft: '6px' }}>({metrics.total_feedback_count || 0} reports)</span>
          </div>
        </div>
        <div style={{ background: '#fff', borderRadius: '14px', padding: '16px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#92400e', fontWeight: 700 }}>Open Reports</div>
          <div style={{ fontSize: '25px', fontWeight: 900, color: '#b45309' }}>{metrics.open_reports || 0}</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid #e2e8f0', marginBottom: '18px' }}>
        {[
          { id: 'analytics', label: 'Analytics & Telemetry', icon: BarChart3 },
          { id: 'verifications', label: `Facilities (${pendingFacilities.length} pending)` },
          { id: 'stale', label: `Inventory Drill-Down (${staleFacilities.length})` },
          { id: 'reports', label: `Reports (${reports.filter(r => r.status === 'open').length} open)` },
          { id: 'catalog', label: 'Master Catalog' },
          { id: 'audit', label: `Audit Logs (${auditLogs.length})` }
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 14px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === tab.id ? '3px solid #0284c7' : '3px solid transparent',
              color: activeTab === tab.id ? '#0284c7' : '#475569',
              fontWeight: 800,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'analytics' && <AnalyticsGraphView metrics={metrics} />}

      {activeTab === 'verifications' && (
        <div style={{ background: '#fff', borderRadius: '16px', padding: '22px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '14px' }}>All Registered Facilities &amp; Reliability Rates</h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '10px' }}>Facility</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Reliability (Rate &amp; Count)</th>
                  <th style={{ padding: '10px' }}>Stale / Total</th>
                  <th style={{ padding: '10px' }}>Governance</th>
                </tr>
              </thead>
              <tbody>
                {allFacilities.map(f => (
                  <tr key={f.id} data-testid={`admin-facility-row-${f.id}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{f.name}</td>
                    <td style={{ padding: '10px' }}>
                      <span className={f.status === 'verified' ? 'badge-instock' : f.status === 'pending' ? 'badge-low' : 'badge-outofstock'}>
                        {f.status.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '10px', fontWeight: 600 }}>
                      {f.reliability?.label || `${f.reliability_score}% (0 samples)`}
                    </td>
                    <td style={{ padding: '10px' }}>{f.inventory_stale || 0} / {f.inventory_total || 0}</td>
                    <td style={{ padding: '10px', display: 'flex', gap: '8px' }}>
                      {f.status !== 'verified' && (
                        <button type="button" onClick={() => handleVerifyFacility(f.id)} className="btn-primary" style={{ padding: '5px 12px', minHeight: '32px', borderRadius: '6px', fontSize: '12px' }}>
                          Approve
                        </button>
                      )}
                      {f.status !== 'suspended' && (
                        <button type="button" onClick={() => handleSuspendFacility(f.id)} style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                          Suspend
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'stale' && (
        <div style={{ background: '#fff', borderRadius: '16px', padding: '22px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '6px' }}>Inventory Quality Drill-Down (Facility → Stale / Unverified Medicines)</h2>
          <p style={{ fontSize: '13px', color: '#475569', marginBottom: '16px' }}>
            Click a facility to inspect individual medicines verified &gt;48h ago or imported without verification.
          </p>
          {staleFacilities.length === 0 ? (
            <div style={{ background: '#ecfdf5', color: '#065f46', padding: '14px', borderRadius: '10px', fontWeight: 700 }}>
              ✓ Zero facilities have stale or unverified stock right now.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {staleFacilities.map(f => {
                const isOpen = expandedStaleId === f.id;
                const meds = drilldownItems[f.id] || f.stale_medicines || [];
                return (
                  <div key={f.id} data-testid={`stale-fac-${f.id}`} style={{ border: '1px solid #fed7aa', background: '#fffbeb', borderRadius: '14px', overflow: 'hidden' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleStaleDrilldown(f)}
                      style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '14px 18px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>{f.name}</div>
                        <div style={{ fontSize: '12px', color: '#9a3412', fontWeight: 700 }}>
                          {f.stale_items} stale/unverified out of {f.total_items} items • Contact: {f.phone}
                        </div>
                      </div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: '#0f766e', fontSize: '12px' }}>
                        {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />} Inspect Medicines
                      </span>
                    </button>

                    {isOpen && (
                      <div data-testid={`stale-drilldown-${f.id}`} style={{ background: '#ffffff', borderTop: '1px solid #fed7aa', padding: '14px 18px' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                          <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                              <th style={{ padding: '8px' }}>Medicine</th>
                              <th style={{ padding: '8px' }}>Qty</th>
                              <th style={{ padding: '8px' }}>Method</th>
                              <th style={{ padding: '8px' }}>Last Verified</th>
                            </tr>
                          </thead>
                          <tbody>
                            {meds.map(m => (
                              <tr key={m.inventory_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '8px', fontWeight: 700 }}>{m.brand_name} ({m.strength} {m.form})</td>
                                <td style={{ padding: '8px' }}>{m.quantity ?? '—'}</td>
                                <td style={{ padding: '8px' }}>{m.verification_method || 'none'}</td>
                                <td style={{ padding: '8px', color: '#b45309', fontWeight: 600 }}>
                                  {m.last_verified_at ? new Date(m.last_verified_at).toLocaleString() : 'Never verified'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reports' && (
        <div style={{ background: '#fff', borderRadius: '16px', padding: '22px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '14px' }}>Patient Reports ({reports.length})</h2>
          {reports.length === 0 ? <p style={{ color: '#64748b' }}>No reports submitted.</p> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {reports.map(r => (
                <div key={r.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>{r.facility_name} — {r.status.toUpperCase()}</div>
                    <div style={{ fontSize: '13px', color: '#dc2626' }}>{r.reason}</div>
                  </div>
                  {r.status === 'open' && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" onClick={() => handleResolveReport(r.id, 'resolved')} className="btn-primary" style={{ padding: '6px 12px', minHeight: '34px', borderRadius: '8px', fontSize: '12px' }}>Resolve</button>
                      <button type="button" onClick={() => handleResolveReport(r.id, 'dismissed')} className="btn-secondary" style={{ padding: '6px 12px', minHeight: '34px', borderRadius: '8px', fontSize: '12px' }}>Dismiss</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'catalog' && (
        <form onSubmit={handleAddMedicine} style={{ background: '#fff', borderRadius: '16px', padding: '22px', border: '1px solid #e2e8f0', maxWidth: '640px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800 }}>Add Master Medicine</h2>
          <input type="text" required placeholder="Brand Name" value={newMed.brand_name} onChange={e => setNewMed({ ...newMed, brand_name: e.target.value })} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          <input type="text" required placeholder="Generic Salt" value={newMed.generic_name} onChange={e => setNewMed({ ...newMed, generic_name: e.target.value })} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          <input type="text" required placeholder="Exact Composition" value={newMed.composition} onChange={e => setNewMed({ ...newMed, composition: e.target.value })} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <input type="text" placeholder="Strength (e.g. 650mg)" value={newMed.strength} onChange={e => setNewMed({ ...newMed, strength: e.target.value })} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <select value={newMed.form} onChange={e => setNewMed({ ...newMed, form: e.target.value })} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <option value="tablet">Tablet</option>
              <option value="syrup">Syrup</option>
              <option value="injection">Injection</option>
              <option value="inhaler">Inhaler</option>
            </select>
          </div>
          <button type="submit" className="btn-primary" style={{ borderRadius: '10px' }}>Add Medicine to Catalog</button>
        </form>
      )}

      {activeTab === 'audit' && (
        <div data-testid="admin-audit-tab" style={{ background: '#fff', borderRadius: '16px', padding: '22px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '12px' }}>Governance Audit Logs ({auditLogs.length})</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {auditLogs.map((log, i) => (
              <div key={i} style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: '10px', fontSize: '13px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <strong style={{ color: '#0284c7' }}>{log.action}</strong> • {log.entity} ({log.entity_id}) • Actor: {log.actor_name}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>{new Date(log.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
