import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import FeedbackModal from '../components/FeedbackModal';
import {
  Ticket, Clock, MapPin, Navigation, Phone, CheckCircle2,
  AlertCircle, Trash2, ArrowRight, Pill, ExternalLink, RefreshCw, ThumbsUp
} from 'lucide-react';

export default function MyHoldsView({ t, onNavigateSearch }) {
  const [holds, setHolds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFeedbackHold, setActiveFeedbackHold] = useState(null);

  const loadHolds = () => {
    try {
      // 1. Load local holds
      const local = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
      setHolds(local);
    } catch {
      setHolds([]);
    } finally {
      setLoading(false);
    }

    // 2. If logged in, fetch server reservations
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
      // Re-trigger re-render for ticking countdown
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

  const handleCancelHold = async (hold) => {
    try {
      if (hold.id) {
        await apiClient.cancelReservation(hold.id, hold.access_secret);
      }
      const existing = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
      const updated = existing.map(h =>
        (h.id === hold.id || h.code === hold.code) ? { ...h, status: 'cancelled' } : h
      );
      localStorage.setItem('swasthya_active_holds', JSON.stringify(updated));
      setHolds(prev => prev.map(h => (h.id === hold.id || h.code === hold.code) ? { ...h, status: 'cancelled' } : h));
    } catch (err) {
      alert(err.message || 'Could not cancel hold');
    }
  };

  const getRemainingTime = (expiryString) => {
    if (!expiryString) return { expired: false, label: t?.remaining_4h || '4 hours remaining' };
    const diffMs = new Date(expiryString).getTime() - Date.now();
    if (diffMs <= 0) return { expired: true, label: t?.expired_word || 'Expired' };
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
      {/* View Header */}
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
            <span>{t?.holds_title || 'My Digital Hold Passes'}</span>
          </h1>
          <p style={{ fontSize: '14px', color: '#64748b', marginTop: '4px' }}>
            {t?.holds_sub || 'Active 4-hour medicine reservations saved to this device. Show the 6-digit code at the pharmacy counter to collect.'}
          </p>
        </div>

        <button
          onClick={loadHolds}
          title={t?.btn_refresh || 'Refresh'}
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '8px 12px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '13px',
            color: '#475569'
          }}
        >
          <RefreshCw size={14} />
          <span>{t?.btn_refresh || 'Refresh'}</span>
        </button>
      </div>

      {/* Holds List */}
      {holds.length === 0 ? (
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '48px 24px',
          textAlign: 'center'
        }}>
          <div style={{
            width: '56px',
            height: '56px',
            background: '#f0fdfa',
            color: '#0f766e',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px'
          }}>
            <Pill size={28} />
          </div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
            {t?.holds_empty_title || 'No Active Hold Passes'}
          </h3>
          <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '420px', margin: '8px auto 24px' }}>
            {t?.holds_empty_sub || 'When you find medicines near you, lock a 4-hour hold pass with 1 click. No online payment needed.'}
          </p>
          <button
            onClick={onNavigateSearch}
            className="btn-primary"
            style={{ padding: '10px 20px', borderRadius: '10px' }}
          >
            <span>{t?.holds_search_btn || 'Search Medicines Near You'}</span>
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
            const isCancelled = status === 'cancelled';

            return (
              <div
                key={hold.id || code || idx}
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: isDispensed ? '1px solid #bbf7d0' : ((timeInfo.expired || isCancelled) ? '1px solid #fecaca' : '1.5px solid #0f766e'),
                  padding: '20px',
                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px'
                }}
              >
                {/* Top Row: Medicine & Code */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                        {hold.medicine_name || hold.brand_name || 'Prescription Medicine'}
                      </span>
                      {hold.quantity && (
                        <span style={{ fontSize: '12px', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                          {t?.qty_label || 'Qty'}: {hold.quantity}
                        </span>
                      )}
                    </div>
                    {hold.generic_name && (
                      <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                        {hold.generic_name}
                      </div>
                    )}
                  </div>

                  {/* 6-Digit Pickup Code Block */}
                  <div style={{
                    background: isDispensed ? '#f0fdf4' : ((timeInfo.expired || isCancelled) ? '#fef2f2' : '#0f766e'),
                    color: isDispensed ? '#166534' : ((timeInfo.expired || isCancelled) ? '#991b1b' : '#ffffff'),
                    padding: '8px 16px',
                    borderRadius: '12px',
                    textAlign: 'center',
                    border: isDispensed ? '1px solid #86efac' : 'none'
                  }}>
                    <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700, opacity: 0.9 }}>
                      {isDispensed ? (t?.status_dispensed || 'Dispensed') : isCancelled ? 'Cancelled' : (timeInfo.expired ? (t?.status_expired_code || 'Expired Code') : (t?.pickup_code_short || 'Pickup Code'))}
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: 900, letterSpacing: '3px', fontFamily: 'monospace' }}>
                      {code}
                    </div>
                  </div>
                </div>

                {/* Middle Row: Pharmacy Details */}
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
                        {hold.facility_name || (t?.registered_shop_fallback || 'Registered Medical Shop')}
                      </div>
                      <div style={{ color: '#64748b', fontSize: '12px', marginTop: '2px' }}>
                        {hold.facility_address || (t?.address_on_file || 'Address on file')}
                      </div>
                    </div>
                  </div>

                  {/* Countdown Timer */}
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

                {/* Bottom Row: Actions */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '4px' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {/* Google Maps Link */}
                    {hold.facility_address && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hold.facility_name || ''} ${hold.facility_address}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                      >
                        <Navigation size={13} color="#0f766e" />
                        <span>{t?.btn_open_directions || 'Open Directions'}</span>
                        <ExternalLink size={11} color="#94a3b8" />
                      </a>
                    )}

                    {/* Phone Call */}
                    {hold.facility_phone && (
                      <a
                        href={`tel:${hold.facility_phone}`}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                      >
                        <Phone size={13} color="#0f766e" />
                        <span>{t?.btn_call_store || 'Call Store'}</span>
                      </a>
                    )}

                    {/* Verify / Feedback */}
                    {hold.facility_id && (
                      <button
                        type="button"
                        onClick={() => setActiveFeedbackHold(hold)}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                      >
                        <ThumbsUp size={13} color="#059669" />
                        <span>Verify Stock</span>
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {!isDispensed && !timeInfo.expired && status !== 'cancelled' && status !== 'expired' && hold.id && (
                      <button
                        onClick={() => handleCancelHold(hold)}
                        style={{
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          color: '#b91c1c',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '12px',
                          fontWeight: 600,
                          padding: '5px 10px'
                        }}
                      >
                        Cancel Hold
                      </button>
                    )}

                    <button
                      onClick={() => handleRemoveHold(code)}
                      title={t?.btn_clear_pass || 'Remove from device'}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px'
                      }}
                    >
                      <Trash2 size={13} />
                      <span>{t?.btn_clear_pass || 'Clear Pass'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeFeedbackHold && (
        <FeedbackModal
          facility={{
            id: activeFeedbackHold.facility_id,
            name: activeFeedbackHold.facility_name,
            address: activeFeedbackHold.facility_address
          }}
          reservation={{ id: activeFeedbackHold.id }}
          onClose={() => setActiveFeedbackHold(null)}
          onSuccess={() => {}}
          t={t}
        />
      )}
    </div>
  );
}

