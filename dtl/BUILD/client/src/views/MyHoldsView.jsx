import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import { getTranslatedErrorMessage } from '../utils/errorMessages';
import FeedbackModal from '../components/FeedbackModal';
import ReservationModal from '../components/ReservationModal';
import {
  Ticket, Clock, MapPin, Navigation, Phone, Trash2, ArrowRight,
  Pill, ExternalLink, RefreshCw, ThumbsUp, AlertTriangle, FileText
} from 'lucide-react';

export default function MyHoldsView({ t, onNavigateSearch, deepLinkPass = null }) {
  const [holds, setHolds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeFeedbackHold, setActiveFeedbackHold] = useState(null);
  const [rebookItem, setRebookItem] = useState(null);

  const loadHolds = async () => {
    setError(null);
    // 1. If opened via /r/:id#secret on any device, fetch live server reservation cleanly
    if (deepLinkPass?.id) {
      setLoading(true);
      try {
        const res = await apiClient.getReservationById(deepLinkPass.id, deepLinkPass.secret);
        if (res.reservation) {
          setHolds([{ ...res.reservation, access_secret: deepLinkPass.secret }]);
        }
      } catch (err) {
        setError(getTranslatedErrorMessage(err, t));
        setHolds([]);
      } finally {
        setLoading(false);
      }
      return;
    }

    // 2. Otherwise load device-local holds and refresh live statuses from server via stored access_secret
    let local = [];
    try {
      local = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
      setHolds(local);
    } catch {
      setHolds([]);
    }

    const refreshed = await Promise.all(
      local.map(async (h) => {
        if (!h.id || !h.access_secret) return h;
        try {
          const res = await apiClient.getReservationById(h.id, h.access_secret);
          return res.reservation ? { ...res.reservation, access_secret: h.access_secret } : h;
        } catch {
          return h;
        }
      })
    );

    if (refreshed.length > 0) {
      setHolds(refreshed);
      try {
        localStorage.setItem('swasthya_active_holds', JSON.stringify(refreshed));
      } catch {}
    }

    if (apiClient.getToken()) {
      try {
        const res = await apiClient.getMyReservations();
        if (res.reservations?.length > 0) {
          setHolds(prev => {
            const combined = [...prev];
            const seen = new Set(combined.map(c => c.id || c.code));
            for (const r of res.reservations) {
              if (!seen.has(r.id || r.code)) combined.push(r);
            }
            return combined;
          });
        }
      } catch {}
    }
    setLoading(false);
  };

  useEffect(() => {
    loadHolds();
    const interval = setInterval(() => {
      setHolds(prev => [...prev]);
    }, 1000);
    return () => clearInterval(interval);
  }, [deepLinkPass?.id, deepLinkPass?.secret]);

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
        await apiClient.cancelReservation(hold.id, hold.access_secret || deepLinkPass?.secret);
      }
      const existing = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
      const updated = existing.map(h =>
        (h.id === hold.id || h.code === hold.code) ? { ...h, status: 'cancelled' } : h
      );
      localStorage.setItem('swasthya_active_holds', JSON.stringify(updated));
      setHolds(prev => prev.map(h => (h.id === hold.id || h.code === hold.code) ? { ...h, status: 'cancelled' } : h));
    } catch (err) {
      alert(getTranslatedErrorMessage(err, t));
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
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '24px',
        borderBottom: '1px solid #e2e8f0',
        paddingBottom: '16px',
        flexWrap: 'wrap',
        gap: '10px'
      }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Ticket size={24} color="#0f766e" />
            <span>{deepLinkPass ? 'Shared Medicine Hold Pass' : (t?.holds_title || 'My Reservations')}</span>
          </h1>
          <p style={{ fontSize: '14px', color: '#475569', marginTop: '4px' }}>
            {t?.holds_sub || 'Show your 6-digit pickup code at the pharmacy counter before collect-by expiry.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadHolds}
          className="btn-secondary"
          style={{ padding: '8px 14px', borderRadius: '8px', fontSize: '13px' }}
        >
          <RefreshCw size={14} />
          <span>{t?.btn_refresh || 'Refresh Status'}</span>
        </button>
      </div>

      {error ? (
        <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '16px', padding: '28px', textAlign: 'center', color: '#991b1b' }}>
          <AlertTriangle size={32} style={{ margin: '0 auto 10px' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Cannot Open Reservation Link</h2>
          <p style={{ fontSize: '14px', margin: '8px 0 18px' }}>{error}</p>
          <button type="button" onClick={onNavigateSearch} className="btn-primary" style={{ padding: '10px 20px', borderRadius: '10px' }}>
            Back to Search
          </button>
        </div>
      ) : loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>Loading reservations...</div>
      ) : holds.length === 0 ? (
        <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '48px 24px', textAlign: 'center' }}>
          <Pill size={34} color="#0f766e" style={{ margin: '0 auto 12px' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
            {t?.holds_empty_title || 'No Active Reservations'}
          </h2>
          <p style={{ fontSize: '14px', color: '#475569', maxWidth: '420px', margin: '8px auto 24px' }}>
            {t?.holds_empty_sub || 'Search a medicine and place a free 4-hour hold pass without logging in.'}
          </p>
          <button type="button" onClick={onNavigateSearch} className="btn-primary" style={{ padding: '10px 20px', borderRadius: '10px' }}>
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
            const isRejectedOrExpired = status === 'rejected' || status === 'expired' || (timeInfo.expired && !isDispensed && !isCancelled);
            const collectByLocal = expiry ? new Date(expiry).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

            return (
              <article
                key={hold.id || code || idx}
                data-testid="hold-pass-card"
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: isDispensed ? '1px solid #bbf7d0' : (isRejectedOrExpired || isCancelled ? '1px solid #fecaca' : '2px solid #0f766e'),
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px'
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                        {hold.medicine_name || hold.brand_name || 'Reserved Medicine'}
                      </span>
                      {hold.quantity && (
                        <span style={{ fontSize: '12px', background: '#f1f5f9', color: '#334155', padding: '2px 8px', borderRadius: '6px', fontWeight: 700 }}>
                          Qty: {hold.quantity}
                        </span>
                      )}
                      <span style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#f0fdfa', color: '#0f766e' }}>
                        {status}
                      </span>
                    </div>
                    {hold.generic_name && (
                      <div style={{ fontSize: '13px', color: '#475569', marginTop: '2px' }}>
                        {hold.generic_name} {hold.strength ? `• ${hold.strength}` : ''}
                      </div>
                    )}
                  </div>

                  {/* Large Screenshot-Friendly Code Box */}
                  <div style={{
                    background: isDispensed ? '#f0fdf4' : ((isRejectedOrExpired || isCancelled) ? '#fef2f2' : '#0f766e'),
                    color: isDispensed ? '#166534' : ((isRejectedOrExpired || isCancelled) ? '#991b1b' : '#ffffff'),
                    padding: '10px 18px',
                    borderRadius: '12px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
                      {isDispensed ? 'Dispensed' : isCancelled ? 'Cancelled' : isRejectedOrExpired ? status.toUpperCase() : 'Pickup Code'}
                    </div>
                    <div style={{ fontSize: '30px', fontWeight: 900, letterSpacing: '4px', fontFamily: 'monospace' }}>
                      {code}
                    </div>
                  </div>
                </div>

                {hold.requires_prescription && (
                  <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: '10px', padding: '8px 12px', fontSize: '12px', fontWeight: 600 }}>
                    <FileText size={13} style={{ display: 'inline', verticalAlign: 'middle' }} /> Bring doctor&apos;s prescription when collecting.
                  </div>
                )}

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
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{hold.facility_name}</div>
                      <div style={{ color: '#475569', fontSize: '12px', marginTop: '2px' }}>{hold.facility_address}</div>
                      {hold.today_hours && <div style={{ color: '#0f766e', fontSize: '11px', fontWeight: 600, marginTop: '2px' }}>Today&apos;s Hours: {hold.today_hours}</div>}
                    </div>
                  </div>

                  {!isDispensed && !isCancelled && (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end',
                      background: timeInfo.expired ? '#fee2e2' : '#f0fdfa',
                      color: timeInfo.expired ? '#991b1b' : '#0f766e',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '12px',
                      border: `1px solid ${timeInfo.expired ? '#fca5a5' : '#99f6e4'}`
                    }}>
                      <span><Clock size={13} style={{ display: 'inline', verticalAlign: 'middle' }} /> {timeInfo.label}</span>
                      {collectByLocal && <span style={{ fontSize: '11px', fontWeight: 600 }}>Collect by {collectByLocal}</span>}
                    </div>
                  )}
                </div>

                {/* Next-Best Pharmacy One-Tap Recovery when Rejected or Expired */}
                {isRejectedOrExpired && hold.alternatives?.length > 0 && (
                  <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '12px', padding: '14px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#9a3412', marginBottom: '8px' }}>
                      Hold {status}. Reserve immediately at the next-best verified pharmacy:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {hold.alternatives.map((alt) => (
                        <div key={alt.facility_id} style={{ background: '#ffffff', border: '1px solid #fed7aa', borderRadius: '10px', padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>{alt.facility_name} ({alt.distance_km} km)</div>
                            <div style={{ fontSize: '12px', color: '#475569' }}>{alt.freshness_label} • ₹{alt.unit_price ?? '—'} • {alt.today_hours}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setRebookItem({
                              facility: { id: alt.facility_id, name: alt.facility_name, address: alt.facility_address, phone: alt.facility_phone, today_hours: alt.today_hours },
                              medicine: { id: alt.medicine_id, brand_name: alt.brand_name, generic_name: alt.generic_name, composition: alt.composition, strength: alt.strength, form: alt.form },
                              unit_price: alt.unit_price,
                              today_hours: alt.today_hours
                            })}
                            className="btn-primary"
                            style={{ padding: '6px 12px', minHeight: '36px', borderRadius: '8px', fontSize: '12px' }}
                          >
                            One-Tap Hold Here
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {hold.facility_address && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hold.facility_name || ''} ${hold.facility_address}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                      >
                        <Navigation size={13} /> Directions <ExternalLink size={11} />
                      </a>
                    )}
                    {hold.facility_phone && (
                      <a href={`tel:${hold.facility_phone}`} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}>
                        <Phone size={13} /> Call pharmacy
                      </a>
                    )}
                    {hold.facility_id && (
                      <button type="button" onClick={() => setActiveFeedbackHold(hold)} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}>
                        <ThumbsUp size={13} color="#059669" /> Verify Stock
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {['pending', 'confirmed'].includes(status) && !timeInfo.expired && hold.id && (
                      <button
                        type="button"
                        onClick={() => handleCancelHold(hold)}
                        style={{
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          color: '#b91c1c',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '12px',
                          fontWeight: 700,
                          padding: '6px 12px',
                          minHeight: '36px'
                        }}
                      >
                        Cancel Hold
                      </button>
                    )}

                    {!deepLinkPass && (
                      <button
                        type="button"
                        onClick={() => handleRemoveHold(code)}
                        style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 8px' }}
                      >
                        <Trash2 size={13} /> Clear
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeFeedbackHold && (
        <FeedbackModal
          facility={{ id: activeFeedbackHold.facility_id, name: activeFeedbackHold.facility_name, address: activeFeedbackHold.facility_address }}
          reservation={{ id: activeFeedbackHold.id }}
          onClose={() => setActiveFeedbackHold(null)}
          onSuccess={() => {}}
          t={t}
        />
      )}

      {rebookItem && (
        <ReservationModal
          item={rebookItem}
          user={null}
          onClose={() => setRebookItem(null)}
          onSuccess={() => loadHolds()}
          t={t}
        />
      )}
    </div>
  );
}
