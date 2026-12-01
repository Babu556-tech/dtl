import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import FeedbackModal from '../components/FeedbackModal';
import {
  Ticket, Clock, MapPin, Navigation, Phone, Trash2, ArrowRight,
  Pill, ExternalLink, RefreshCw, ThumbsUp
} from 'lucide-react';

export default function MyHoldsView({ t = {}, onNavigateSearch }) {
  const [holds, setHolds] = useState([]);
  const [activeFeedback, setActiveFeedback] = useState(null);

  const loadHolds = () => {
    try {
      const local = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
      setHolds(local);
    } catch {
      setHolds([]);
    }

    if (apiClient.getToken()) {
      apiClient.getMyReservations()
        .then(res => {
          if (res.reservations && res.reservations.length > 0) {
            setHolds(prev => {
              const combined = [...res.reservations];
              const seen = new Set(combined.map(c => c.id || c.code));
              for (const p of prev) {
                if (!seen.has(p.id || p.code)) combined.push(p);
              }
              return combined;
            });
          }
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadHolds();
    const interval = setInterval(() => {
      setHolds(prev => [...prev]);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleRemoveHold = (codeOrId) => {
    try {
      const existing = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
      const filtered = existing.filter(h => (h.code !== codeOrId && h.pickup_code !== codeOrId && h.id !== codeOrId));
      localStorage.setItem('swasthya_active_holds', JSON.stringify(filtered));
      setHolds(filtered);
    } catch {}
  };

  const getRemainingTime = (expiryString) => {
    if (!expiryString) return { expired: false, label: t.hours_remaining_fallback || '4 hours remaining' };
    const diffMs = new Date(expiryString).getTime() - Date.now();
    if (diffMs <= 0) return { expired: true, label: t.expired_label || 'Expired' };
    const hours = Math.floor(diffMs / 3600000);
    const minutes = Math.floor((diffMs % 3600000) / 60000);
    const seconds = Math.floor((diffMs % 60000) / 1000);
    return {
      expired: false,
      label: `${String(hours).padStart(2, '0')}h : ${String(minutes).padStart(2, '0')}m : ${String(seconds).padStart(2, '0')}s`
    };
  };

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '24px 16px' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '24px',
        borderBottom: '1px solid #e2e8f0',
        paddingBottom: '16px'
      }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Ticket size={24} color="#0f766e" />
            <span>{t.holds_title || 'My Digital Hold Passes'}</span>
          </h1>
          <p style={{ fontSize: '14px', color: '#64748b', marginTop: '4px' }}>
            {t.holds_subtitle || 'Active 4-hour medicine reservations linked to your account or device.'}
          </p>
        </div>

        <button
          onClick={loadHolds}
          title={t.btn_refresh || 'Refresh'}
          className="btn-secondary"
          style={{ padding: '8px 12px', fontSize: '13px' }}
        >
          <RefreshCw size={14} />
          <span>{t.btn_refresh || 'Refresh'}</span>
        </button>
      </div>

      {holds.length === 0 ? (
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '48px 24px',
          textAlign: 'center'
        }}>
          <div style={{
            width: '56px', height: '56px',
            background: '#f0fdfa', color: '#0f766e',
            borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px'
          }}>
            <Pill size={28} />
          </div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
            {t.no_holds_title || 'No Active Hold Passes'}
          </h3>
          <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '420px', margin: '8px auto 24px' }}>
            {t.no_holds_sub || 'Find medicines at nearby pharmacies or hospitals and lock a 4-hour hold pass with a 6-digit pickup code.'}
          </p>
          <button onClick={onNavigateSearch} className="btn-primary" style={{ padding: '10px 20px', borderRadius: '10px' }}>
            <span>{t.search_near_you || 'Search Medicines Near You'}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {holds.map((hold, idx) => {
            const code = hold.code || hold.pickup_code || '------';
            const expiry = hold.expires_at || hold.hold_expires_at;
            const timeInfo = getRemainingTime(expiry);
            const status = hold.status || 'pending';
            const isDispensed = status === 'collected' || status === 'completed';

            return (
              <div
                key={hold.id || code || idx}
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: isDispensed ? '1px solid #bbf7d0' : (timeInfo.expired ? '1px solid #fecaca' : '1.5px solid #0f766e'),
                  padding: '20px',
                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px'
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                        {hold.medicine_name || hold.brand_name || 'Prescription Medicine'}
                      </span>
                      {hold.quantity && (
                        <span style={{ fontSize: '12px', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                          {t.qty_label || 'Qty'}: {hold.quantity}
                        </span>
                      )}
                      {hold.total_amount !== null && hold.total_amount !== undefined && (
                        <span style={{ fontSize: '12px', background: '#f0fdfa', color: '#0f766e', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                          {hold.total_amount === 0 ? (t.free_amount || 'Free (₹0)') : `${t.amount_label || 'Amount'}: ₹${hold.total_amount}`}
                        </span>
                      )}
                    </div>
                    {hold.generic_name && (
                      <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                        {hold.generic_name}
                      </div>
                    )}
                  </div>

                  <div style={{
                    background: isDispensed ? '#f0fdf4' : (timeInfo.expired ? '#fef2f2' : '#0f766e'),
                    color: isDispensed ? '#166534' : (timeInfo.expired ? '#991b1b' : '#ffffff'),
                    padding: '8px 16px',
                    borderRadius: '12px',
                    textAlign: 'center',
                    border: isDispensed ? '1px solid #86efac' : 'none'
                  }}>
                    <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700, opacity: 0.9 }}>
                      {isDispensed ? (t.dispensed_label || 'Dispensed') : (timeInfo.expired ? (t.expired_code_label || 'Expired Code') : (t.pickup_code_label || 'Pickup Code'))}
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: 900, letterSpacing: '3px', fontFamily: 'monospace' }}>
                      {code}
                    </div>
                  </div>
                </div>

                <div style={{
                  background: '#f8fafc',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  fontSize: '13px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <MapPin size={16} color="#0f766e" style={{ marginTop: '2px', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {hold.facility_name || 'Registered Facility'}
                      </div>
                      {hold.facility_address && (
                        <div style={{ color: '#64748b', fontSize: '12px', marginTop: '2px' }}>
                          {hold.facility_address}
                        </div>
                      )}
                    </div>
                  </div>

                  {!isDispensed && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: timeInfo.expired ? '#fee2e2' : '#f0fdfa',
                      color: timeInfo.expired ? '#991b1b' : '#0f766e',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '12px',
                      border: `1px solid ${timeInfo.expired ? '#fca5a5' : '#99f6e4'}`
                    }}>
                      <Clock size={14} />
                      <span>{timeInfo.label}</span>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '4px' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {hold.facility_address && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hold.facility_name || ''} ${hold.facility_address}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                      >
                        <Navigation size={13} color="#0f766e" />
                        <span>{t.btn_directions || 'Directions'}</span>
                        <ExternalLink size={11} color="#94a3b8" />
                      </a>
                    )}

                    {hold.facility_phone && (
                      <a
                        href={`tel:${hold.facility_phone}`}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                      >
                        <Phone size={13} color="#0f766e" />
                        <span>{t.btn_call_facility || 'Call Facility'}</span>
                      </a>
                    )}

                    {hold.facility_id && (
                      <button
                        type="button"
                        onClick={() => setActiveFeedback({
                          facility: { id: hold.facility_id, name: hold.facility_name, address: hold.facility_address },
                          reservation: hold
                        })}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                      >
                        <ThumbsUp size={13} color="#059669" />
                        <span>{t.btn_verify_rate || 'Verify & Rate'}</span>
                      </button>
                    )}
                  </div>

                  <button
                    onClick={() => handleRemoveHold(code)}
                    title={t.btn_clear_pass || 'Remove from device'}
                    style={{
                      background: 'transparent', border: 'none', color: '#94a3b8',
                      cursor: 'pointer', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 8px'
                    }}
                  >
                    <Trash2 size={13} />
                    <span>{t.btn_clear_pass || 'Clear Pass'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeFeedback && (
        <FeedbackModal
          facility={activeFeedback.facility}
          reservation={activeFeedback.reservation}
          onClose={() => setActiveFeedback(null)}
          onSuccess={loadHolds}
          t={t}
        />
      )}
    </div>
  );
}
