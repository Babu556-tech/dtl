import React, { useState, useEffect } from 'react';
import { Microscope, Check, Plus, RefreshCw, CalendarCheck2, Trash2 } from 'lucide-react';
import { apiClient } from '../../services/api';

const STATUS_OPTIONS = [
  'AVAILABLE',
  'LIMITED_AVAILABILITY',
  'APPOINTMENT_REQUIRED',
  'TEMPORARILY_UNAVAILABLE',
  'NOT_OFFERED'
];

export default function StaffDiagnosticsTab({ facilityId, isVerified }) {
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState([]);
  const [catalogOptions, setCatalogOptions] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [notice, setNotice] = useState(null);

  const [newServiceId, setNewServiceId] = useState('');
  const [newStatus, setNewStatus] = useState('AVAILABLE');
  const [newPrice, setNewPrice] = useState('');
  const [newTurnaround, setNewTurnaround] = useState('');
  const [newHomeCollection, setNewHomeCollection] = useState(false);

  const loadData = async () => {
    if (!facilityId) return;
    setLoading(true);
    try {
      const [srvRes, apptRes] = await Promise.all([
        apiClient.getStaffDiagnosticServices(facilityId),
        apiClient.getStaffDiagnosticAppointments(facilityId)
      ]);
      setServices(srvRes.services || []);
      setCatalogOptions(srvRes.catalogOptions || []);
      setAppointments(apptRes.appointments || []);
      if (srvRes.catalogOptions?.length > 0 && !newServiceId) {
        setNewServiceId(srvRes.catalogOptions[0].id);
      }
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Unable to load diagnostic services.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [facilityId]);

  const handleAddService = async (e) => {
    e.preventDefault();
    if (!newServiceId) return;
    setNotice(null);
    try {
      await apiClient.saveStaffDiagnosticService({
        facilityId,
        serviceId: newServiceId,
        availabilityStatus: newStatus,
        price: newPrice.trim() === '' ? null : Number(newPrice),
        turnaroundTime: newTurnaround.trim() || null,
        homeCollectionAvailable: newHomeCollection,
        markVerified: isVerified
      });
      setNewPrice('');
      setNewTurnaround('');
      setNewServiceId('');
      setNotice({ ok: true, text: 'Diagnostic service saved.' });
      await loadData();
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Failed to save service.' });
    }
  };

  const handleQuickUpdate = async (row, nextStatus, nextPriceStr) => {
    try {
      await apiClient.saveStaffDiagnosticService({
        facilityId,
        serviceId: row.serviceId,
        availabilityStatus: nextStatus,
        price: nextPriceStr === '' ? null : Number(nextPriceStr),
        turnaroundTime: row.turnaroundTime,
        homeCollectionAvailable: row.homeCollectionAvailable,
        markVerified: isVerified
      });
      setNotice({ ok: true, text: `Updated ${row.serviceName}.` });
      await loadData();
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Update failed.' });
    }
  };

  const handleVerify = async (row) => {
    try {
      await apiClient.verifyStaffDiagnosticService(row.serviceId, facilityId);
      setNotice({ ok: true, text: `Marked ${row.serviceName} as physically verified.` });
      await loadData();
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Verification failed.' });
    }
  };

  const handleRemove = async (row) => {
    try {
      await apiClient.deleteStaffDiagnosticService(row.serviceId, facilityId);
      setNotice({ ok: true, text: `Removed ${row.serviceName} from facility services.` });
      await loadData();
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Could not remove service.' });
    }
  };

  const handleApptStatus = async (apptId, status) => {
    try {
      await apiClient.updateStaffDiagnosticAppointment(apptId, status);
      setNotice({ ok: true, text: `Appointment marked ${status}.` });
      await loadData();
    } catch (err) {
      setNotice({ ok: false, text: err?.message || 'Unable to update appointment.' });
    }
  };

  return (
    <div data-testid="staff-diagnostics-panel" style={{ display: 'grid', gap: '16px' }}>
      {notice && (
        <div role="status" style={{ padding: '10px 14px', borderRadius: '10px', fontSize: '13px', fontWeight: 700, background: notice.ok ? '#ecfdf5' : '#fef2f2', color: notice.ok ? '#065f46' : '#991b1b', border: `1px solid ${notice.ok ? '#a7f3d0' : '#fecaca'}` }}>
          {notice.text}
        </div>
      )}

      {/* Add Service From 14-Service Master Catalog */}
      <form onSubmit={handleAddService} className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Microscope size={17} color="#0f766e" /> Add Diagnostic Service ({catalogOptions.length} available from catalog)
          </h2>
          <button type="button" onClick={loadData} className="btn-secondary" style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {catalogOptions.length === 0 ? (
          <p style={{ fontSize: '13px', color: '#475569' }}>All 14 curated diagnostic services are already configured for your facility.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', alignItems: 'center' }}>
            <select value={newServiceId} onChange={(e) => setNewServiceId(e.target.value)} style={{ minHeight: '42px', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
              {catalogOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.category})</option>
              ))}
            </select>
            <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={{ minHeight: '42px', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <input type="number" min="0" step="1" placeholder="Price INR (optional)" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} style={{ minHeight: '42px', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
            <input type="text" placeholder="Turnaround (e.g., 4 hrs)" value={newTurnaround} onChange={(e) => setNewTurnaround(e.target.value)} style={{ minHeight: '42px', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              <input type="checkbox" checked={newHomeCollection} onChange={(e) => setNewHomeCollection(e.target.checked)} />
              Home collection
            </label>
            <button type="submit" disabled={!isVerified} className="btn-primary" style={{ minHeight: '42px' }}>
              <Plus size={15} /> Add Service
            </button>
          </div>
        )}
      </form>

      {/* Facility Services List */}
      <div className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
        <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
          Configured Facility Diagnostic Services ({services.length})
        </h3>
        {loading ? (
          <p style={{ fontSize: '13px', color: '#475569' }}>Loading services...</p>
        ) : services.length === 0 ? (
          <p style={{ fontSize: '13px', color: '#475569' }}>No diagnostic services configured yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {services.map((srv) => (
              <div key={srv.serviceId} style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: srv.isStale ? '#fffbeb' : '#f8fafc', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
                    {srv.serviceName} <span className="pill pill-slate" style={{ marginLeft: '6px' }}>{srv.category}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                    Status: <strong>{srv.availabilityStatus}</strong> · Price: <strong>{srv.priceDisplay}</strong> · {srv.freshnessLabel}
                    {srv.homeCollectionAvailable ? ' · Home collection' : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    aria-label={`Availability for ${srv.serviceName}`}
                    value={srv.rawAvailabilityStatus || srv.availabilityStatus}
                    onChange={(e) => handleQuickUpdate(srv, e.target.value, srv.price === null ? '' : String(srv.price))}
                    style={{ minHeight: '36px', padding: '4px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid={`verify-service-${srv.serviceId}`}
                    disabled={!isVerified}
                    onClick={() => handleVerify(srv)}
                    className="btn-secondary"
                    style={{ minHeight: '36px', padding: '4px 10px', fontSize: '12px' }}
                  >
                    <Check size={13} /> Verify now
                  </button>
                  <button
                    type="button"
                    data-testid={`remove-service-${srv.serviceId}`}
                    onClick={() => handleRemove(srv)}
                    className="btn-secondary"
                    style={{ minHeight: '36px', padding: '4px 10px', fontSize: '12px', color: '#b91c1c' }}
                    aria-label={`Remove ${srv.serviceName}`}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Diagnostic Appointment Requests Queue */}
      <div className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
        <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <CalendarCheck2 size={16} color="#0f766e" /> Diagnostic Appointment Requests ({appointments.length})
        </h3>
        {appointments.length === 0 ? (
          <p style={{ fontSize: '13px', color: '#475569' }}>No diagnostic appointment requests received yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {appointments.map((a) => (
              <div key={a.id} style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ fontSize: '13px' }}>
                  <strong>{a.serviceName}</strong> — {a.patientName} ({a.patientContact})<br />
                  <span style={{ color: '#475569', fontSize: '12px' }}>
                    Ref: {a.referenceNumber} · Date: {a.preferredDate} {a.preferredTime || ''} · Status: <strong>{a.status}</strong>
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {['REQUESTED', 'PENDING_FACILITY_CONFIRMATION'].includes(a.status) && (
                    <>
                      <button type="button" onClick={() => handleApptStatus(a.id, 'CONFIRMED')} className="btn-primary" style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}>Confirm</button>
                      <button type="button" onClick={() => handleApptStatus(a.id, 'REJECTED')} className="btn-secondary" style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}>Reject</button>
                    </>
                  )}
                  {a.status === 'CONFIRMED' && (
                    <button type="button" onClick={() => handleApptStatus(a.id, 'COMPLETED')} className="btn-primary" style={{ minHeight: '34px', padding: '4px 10px', fontSize: '12px' }}>Complete</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

