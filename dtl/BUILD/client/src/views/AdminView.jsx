import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import AnalyticsGraphView from '../components/AnalyticsGraphView';
import {
  ShieldAlert, CheckCircle, XCircle, RefreshCw, AlertTriangle,
  Building, Pill, Activity, BarChart3, Clock, Users, FileText,
  Lock, Sparkles, KeyRound, Phone, ShieldCheck
} from 'lucide-react';
import { SafeSignInButton } from '../components/ClerkWrapper';

export default function AdminView({ user, onUserLogin }) {
  // Directorate Security Gate State - Username & Password
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [metrics, setMetrics] = useState({});
  const [pendingFacilities, setPendingFacilities] = useState([]);
  const [allFacilities, setAllFacilities] = useState([]);
  const [reports, setReports] = useState([]);
  const [staleFacilities, setStaleFacilities] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('analytics'); // 'analytics', 'verifications', 'reports', 'stale', 'catalog', 'audit'
  const [loading, setLoading] = useState(false);

  // New Medicine Form State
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

  useEffect(() => {
    loadAdminData();
  }, [user]);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [mRes, facRes, repRes, staleRes, auditRes] = await Promise.all([
        apiClient.getAdminMetrics().catch(() => ({ metrics: {} })),
        apiClient.getAdminFacilities().catch(() => ({ facilities: [] })),
        apiClient.getAdminReports().catch(() => ({ reports: [] })),
        apiClient.getStaleFacilities().catch(() => ({ stale_facilities: [] })),
        apiClient.getAuditLogs().catch(() => ({ logs: [] }))
      ]);

      setMetrics(mRes.metrics || {});
      setAllFacilities(facRes.facilities || []);
      setPendingFacilities((facRes.facilities || []).filter(f => f.status === 'pending'));
      setReports(repRes.reports || []);
      setStaleFacilities(staleRes.stale_facilities || []);
      setAuditLogs(auditRes.logs || []);
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Verify Facility
  const handleVerifyFacility = async (facId) => {
    try {
      await apiClient.verifyFacility(facId);
      alert('Facility verified and approved for public search!');
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Verification failed');
    }
  };

  // Suspend Facility
  const handleSuspendFacility = async (facId) => {
    const reason = prompt('Reason for suspension:', 'Non-compliance with stock freshness policy');
    if (!reason) return;
    try {
      await apiClient.suspendFacility(facId, reason);
      alert('Facility suspended.');
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Suspension failed');
    }
  };

  // Resolve Report
  const handleResolveReport = async (reportId, action) => {
    try {
      await apiClient.resolveReport(reportId, action);
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Report action failed');
    }
  };

  // Run Manual Sweep
  const handleRunSweep = async () => {
    try {
      const res = await apiClient.triggerSweep();
      alert(`System sweep completed! ${res.holds_expired} expired holds cleared.`);
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Sweep failed');
    }
  };

  // Add Master Medicine
  const handleAddMedicine = async (e) => {
    e.preventDefault();
    try {
      const aliases = [];
      if (newMed.aliasEn) aliases.push({ alias: newMed.aliasEn, language: 'en' });
      if (newMed.aliasKn) aliases.push({ alias: newMed.aliasKn, language: 'kn' });
      if (newMed.aliasHi) aliases.push({ alias: newMed.aliasHi, language: 'hi' });

      await apiClient.request('/admin/medicines', {
        method: 'POST',
        body: JSON.stringify({
          brand_name: newMed.brand_name,
          generic_name: newMed.generic_name,
          composition: newMed.composition,
          strength: newMed.strength,
          form: newMed.form,
          aliases
        })
      });

      alert('Medicine and multilingual aliases registered to master catalog!');
      setNewMed({ brand_name: '', generic_name: '', composition: '', strength: '', form: 'tablet', aliasEn: '', aliasKn: '', aliasHi: '' });
      loadAdminData();
    } catch (err) {
      alert(err.message || 'Failed to add medicine');
    }
  };

  const handleAdminLogin = async (e) => {
    if (e) e.preventDefault();
    if (!adminUsername.trim() || !adminPassword) {
      setAuthError('Please enter directorate officer username and password');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.login(adminUsername.trim().toLowerCase(), adminPassword, 'admin');
      if (onUserLogin) onUserLogin(res.user);
      loadAdminData();
    } catch (err) {
      setAuthError(err.message || 'Directorate authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  // Enforce Role Gate: Must be logged in as Directorate Admin
  if (!user || user.role !== 'admin') {
    return (
      <div style={{ maxWidth: '560px', margin: '48px auto', padding: '0 20px', fontFamily: "'Public Sans', -apple-system, sans-serif" }}>
        <div style={{
          background: '#ffffff',
          borderRadius: '24px',
          padding: '36px',
          border: '1.5px solid #cbd5e1',
          boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.15)',
          textAlign: 'center'
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            background: '#eff6ff',
            color: '#0284c7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 4px 12px rgba(2, 132, 199, 0.15)'
          }}>
            <ShieldAlert size={28} />
          </div>

          <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: '#0284c7', letterSpacing: '0.08em' }}>
            Admin Access
          </span>
          <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px', marginBottom: '8px' }}>
            Admin Login
          </h2>
          <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.5, marginBottom: '24px' }}>
            Sign in as admin to verify medical shops, manage medicine catalog, and refresh stock.
          </p>

          {/* Real Clerk Sign-In Button */}
          <div style={{ marginBottom: '24px' }}>
            <SafeSignInButton mode="modal">
              <button
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '13px 20px',
                  fontSize: '14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.25)'
                }}
              >
                <Lock size={16} color="#38bdf8" />
                <span>Sign In with Clerk</span>
              </button>
            </SafeSignInButton>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', margin: '20px 0', color: '#94a3b8', fontSize: '12px' }}>
            <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
            <span style={{ padding: '0 10px', fontWeight: 600 }}>OR SIGN IN WITH USERNAME & PASSWORD</span>
            <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
          </div>

          {authError && (
            <div style={{
              background: '#fef2f2',
              color: '#b91c1c',
              border: '1px solid #fecaca',
              padding: '10px 14px',
              borderRadius: '10px',
              fontSize: '13px',
              marginBottom: '16px',
              textAlign: 'left'
            }}>
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} style={{ textAlign: 'left' }}>
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Admin Username
              </label>
              <input
                type="text"
                placeholder="Enter admin username or email"
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  background: '#f8fafc',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Admin Password
              </label>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter admin password"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '10px',
                  background: '#f8fafc',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              style={{
                width: '100%',
                background: '#0f172a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '12px',
                padding: '12px',
                fontSize: '14px',
                fontWeight: 700,
                cursor: authLoading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <ShieldCheck size={16} />
              <span>{authLoading ? 'Signing in...' : 'Sign In as Admin'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '16px 20px 40px' }}>
      {/* Top Admin Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: 'white',
        borderRadius: '24px',
        padding: '24px 28px',
        marginBottom: '24px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#94a3b8', fontWeight: 600 }}>
            <ShieldAlert size={16} color="#38bdf8" /> ADMIN PANEL
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, marginTop: '4px' }}>
            Admin Dashboard
          </h1>
          <p style={{ fontSize: '13px', color: '#cbd5e1', marginTop: '2px' }}>
            Verify medical shops, manage medicines, and refresh outdated stock.
          </p>
        </div>

        <button
          onClick={handleRunSweep}
          style={{
            background: '#0284c7',
            color: 'white',
            border: 'none',
            padding: '10px 18px',
            borderRadius: '12px',
            fontWeight: 700,
            fontSize: '13px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <RefreshCw size={15} /> Refresh Outdated Stock
        </button>
      </div>

      {/* KPI Counters */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Verified Medical Shops</div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
            {metrics.verified_facilities || 0}
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 500, marginLeft: '6px' }}>/ {metrics.total_facilities || 0} total</span>
          </div>
        </div>

        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#166534', fontWeight: 600 }}>Updated This Week</div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#15803d', marginTop: '4px' }}>
            {metrics.freshness_24h_percent || 0}%
          </div>
        </div>

        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#0369a1', fontWeight: 600 }}>Customer Trust Rate</div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#0284c7', marginTop: '4px' }}>
            {metrics.availability_trust_rate || 0}%
          </div>
        </div>

        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#92400e', fontWeight: 600 }}>Open Reports</div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>
            {metrics.open_reports || 0}
          </div>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid #e2e8f0', marginBottom: '20px' }}>
        <button
          onClick={() => setActiveTab('analytics')}
          style={{
            padding: '10px 18px',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'analytics' ? '3px solid #0284c7' : '3px solid transparent',
            color: activeTab === 'analytics' ? '#0284c7' : '#64748b',
            fontWeight: 800,
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <BarChart3 size={16} /> Analytics & Trends
        </button>

        <button
          onClick={() => setActiveTab('verifications')}
          style={{
            padding: '10px 18px',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'verifications' ? '3px solid #0284c7' : '3px solid transparent',
            color: activeTab === 'verifications' ? '#0284c7' : '#64748b',
            fontWeight: 800,
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          Shop Approvals ({pendingFacilities.length} pending)
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          style={{
            padding: '10px 18px',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'reports' ? '3px solid #0284c7' : '3px solid transparent',
            color: activeTab === 'reports' ? '#0284c7' : '#64748b',
            fontWeight: 800,
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          User Reports ({reports.filter(r => r.status === 'open').length} open)
        </button>

        <button
          onClick={() => setActiveTab('stale')}
          style={{
            padding: '10px 18px',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'stale' ? '3px solid #0284c7' : '3px solid transparent',
            color: activeTab === 'stale' ? '#0284c7' : '#64748b',
            fontWeight: 800,
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          Stale Monitor ({staleFacilities.length})
        </button>

        <button
          onClick={() => setActiveTab('catalog')}
          style={{
            padding: '10px 18px',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'catalog' ? '3px solid #0284c7' : '3px solid transparent',
            color: activeTab === 'catalog' ? '#0284c7' : '#64748b',
            fontWeight: 800,
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          Master Medicine Catalog
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          style={{
            padding: '10px 18px',
            background: 'transparent',
            border: 'none',
            borderBottom: activeTab === 'audit' ? '3px solid #0284c7' : '3px solid transparent',
            color: activeTab === 'audit' ? '#0284c7' : '#64748b',
            fontWeight: 800,
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          Audit Logs
        </button>
      </div>

      {/* Tab 0: Observatory Graphs & Analytics */}
      {activeTab === 'analytics' && (
        <AnalyticsGraphView metrics={metrics} facilities={allFacilities} />
      )}

      {/* Tab 1: Facility Verification Queue */}
      {activeTab === 'verifications' && (
        <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '16px' }}>
            Health Centres Awaiting Verification
          </h2>

          {pendingFacilities.length === 0 ? (
            <p style={{ color: '#166534', background: '#f0fdf4', padding: '16px', borderRadius: '12px' }}>
              ✓ All health facilities are verified and up to date!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {pendingFacilities.map(f => (
                <div key={f.id} style={{ border: '1px solid #fed7aa', background: '#fffaf5', padding: '18px', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '16px', color: '#0f172a' }}>{f.name}</div>
                    <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>{f.address}</div>
                    <div style={{ fontSize: '12px', color: '#9a3412', marginTop: '4px', fontWeight: 600 }}>
                      Type: {f.type.toUpperCase()} • Contact: {f.phone}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handleVerifyFacility(f.id)}
                      style={{
                        background: '#059669',
                        color: 'white',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      Approve & Verify
                    </button>
                    <button
                      onClick={() => handleSuspendFacility(f.id)}
                      style={{
                        background: '#fee2e2',
                        color: '#b91c1c',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* All Verified Facilities Summary */}
          <div style={{ marginTop: '32px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#334155', marginBottom: '12px' }}>
              All Registered Facilities ({allFacilities.length})
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '10px 14px' }}>Name</th>
                    <th style={{ padding: '10px 14px' }}>Type</th>
                    <th style={{ padding: '10px 14px' }}>Status</th>
                    <th style={{ padding: '10px 14px' }}>Reliability</th>
                    <th style={{ padding: '10px 14px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {allFacilities.map(f => (
                    <tr key={f.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 14px', fontWeight: 700 }}>{f.name}</td>
                      <td style={{ padding: '12px 14px', color: '#64748b' }}>{f.type}</td>
                      <td style={{ padding: '12px 14px' }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: f.status === 'verified' ? '#dcfce7' : f.status === 'pending' ? '#fef3c7' : '#fee2e2',
                          color: f.status === 'verified' ? '#166534' : f.status === 'pending' ? '#92400e' : '#b91c1c'
                        }}>
                          {f.status.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '12px 14px', fontWeight: 700, color: '#059669' }}>
                        {f.reliability_score}%
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        {f.status === 'verified' ? (
                          <button
                            onClick={() => handleSuspendFacility(f.id)}
                            style={{ background: '#fee2e2', color: '#b91c1c', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', cursor: 'pointer' }}
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            onClick={() => handleVerifyFacility(f.id)}
                            style={{ background: '#ecfdf5', color: '#059669', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '11px', cursor: 'pointer' }}
                          >
                            Activate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: User Reports Queue */}
      {activeTab === 'reports' && (
        <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '16px' }}>
            Inaccurate Data & Wasted Trip Reports ({reports.length})
          </h2>

          {reports.length === 0 ? (
            <p style={{ color: '#64748b', textAlign: 'center', padding: '30px' }}>No reports recorded.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {reports.map(r => (
                <div key={r.id} style={{ border: '1px solid #e2e8f0', borderRadius: '16px', padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
                        🏥 {r.facility_name}
                      </div>
                      <div style={{ fontSize: '13px', color: '#dc2626', fontWeight: 600, marginTop: '2px' }}>
                        Report: {r.reason}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                        Reported by: {r.user_name || 'Patient'} ({r.user_phone || 'Guest'}) • Status: <strong>{r.status.toUpperCase()}</strong>
                      </div>
                    </div>

                    {r.status === 'open' && (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => handleResolveReport(r.id, 'resolved')}
                          style={{ background: '#059669', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Resolve (Warn Facility)
                        </button>
                        <button
                          onClick={() => handleResolveReport(r.id, 'dismissed')}
                          style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Stale Monitor */}
      {activeTab === 'stale' && (
        <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
            Facilities with Aging or Stale Stock (&gt;48 Hours)
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
            These facilities will have their listings marked as "Unverified" and ranked lowest in patient searches until refreshed.
          </p>

          {staleFacilities.length === 0 ? (
            <p style={{ color: '#166534', background: '#f0fdf4', padding: '16px', borderRadius: '12px' }}>
              ✓ All active facilities have updated their inventory within the freshness window!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {staleFacilities.map(f => (
                <div key={f.id} style={{ border: '1px solid #fecaca', background: '#fffafa', padding: '16px', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>{f.name}</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>{f.address} • Contact: {f.phone}</div>
                    <div style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', fontWeight: 600 }}>
                      Latest update: {f.latest_stock_update ? new Date(f.latest_stock_update).toLocaleString() : 'Never'}
                    </div>
                  </div>

                  <a
                    href={`tel:${f.phone}`}
                    style={{
                      background: '#0284c7',
                      color: 'white',
                      textDecoration: 'none',
                      padding: '8px 14px',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontWeight: 700
                    }}
                  >
                    Call & Prompt Update
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Master Medicine Catalog Form */}
      {activeTab === 'catalog' && (
        <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', border: '1px solid #e2e8f0', maxWidth: '680px' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
            Register Master Medicine & Multilingual Aliases
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
            Add new medicines to the statewide catalog with vernacular search keywords in English, Kannada, and Hindi.
          </p>

          <form onSubmit={handleAddMedicine}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Brand Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dolo 650"
                  value={newMed.brand_name}
                  onChange={e => setNewMed({ ...newMed, brand_name: e.target.value })}
                  style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Generic Salt Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Paracetamol"
                  value={newMed.generic_name}
                  onChange={e => setNewMed({ ...newMed, generic_name: e.target.value })}
                  style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Exact Composition</label>
              <input
                type="text"
                required
                placeholder="e.g. Paracetamol IP 650mg"
                value={newMed.composition}
                onChange={e => setNewMed({ ...newMed, composition: e.target.value })}
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Strength</label>
                <input
                  type="text"
                  placeholder="e.g. 650mg"
                  value={newMed.strength}
                  onChange={e => setNewMed({ ...newMed, strength: e.target.value })}
                  style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>Form</label>
                <select
                  value={newMed.form}
                  onChange={e => setNewMed({ ...newMed, form: e.target.value })}
                  style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1' }}
                >
                  <option value="tablet">Tablet</option>
                  <option value="syrup">Syrup</option>
                  <option value="injection">Injection</option>
                  <option value="ointment">Ointment</option>
                  <option value="inhaler">Inhaler</option>
                </select>
              </div>
            </div>

            {/* Vernacular Aliases */}
            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '14px', marginBottom: '16px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                Vernacular Search Aliases
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="English alias (e.g. Fever tab)"
                  value={newMed.aliasEn}
                  onChange={e => setNewMed({ ...newMed, aliasEn: e.target.value })}
                  style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <input
                  type="text"
                  placeholder="ಕನ್ನಡ alias (e.g. ಜ್ವರದ ಮಾತ್ರೆ)"
                  value={newMed.aliasKn}
                  onChange={e => setNewMed({ ...newMed, aliasKn: e.target.value })}
                  style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <input
                  type="text"
                  placeholder="हिंदी alias (e.g. बुखार की गोली)"
                  value={newMed.aliasHi}
                  onChange={e => setNewMed({ ...newMed, aliasHi: e.target.value })}
                  style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
              </div>
            </div>

            <button
              type="submit"
              style={{
                width: '100%',
                background: '#0f172a',
                color: 'white',
                border: 'none',
                padding: '12px',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              Add Medicine to State Catalog
            </button>
          </form>
        </div>
      )}

      {/* Tab 5: Audit Logs */}
      {activeTab === 'audit' && (
        <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '16px' }}>
            System Audit Trail ({auditLogs.length})
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {auditLogs.map((log, i) => (
              <div key={i} style={{ padding: '12px 14px', background: '#f8fafc', borderRadius: '10px', fontSize: '13px', display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <strong style={{ color: '#0284c7' }}>{log.action}</strong> • Entity: {log.entity} ({log.entity_id})
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                    Actor: {log.actor_name || 'System Admin'} ({log.actor_role || 'admin'})
                  </div>
                </div>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                  {new Date(log.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
