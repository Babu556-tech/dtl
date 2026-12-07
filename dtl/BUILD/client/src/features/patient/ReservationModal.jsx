import React, { useState, useEffect } from 'react';
import { apiClient } from '../../shared/api';
import { getTranslatedErrorMessage } from '../../shared/errorMessages';
import {
  X, Clock, ShieldCheck, AlertCircle, Navigation, Phone,
  Ticket, Copy, Check, User, FileText, Link2, RefreshCw, XCircle
} from 'lucide-react';

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'idem-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
}

export default function ReservationModal({ item, user, onClose, onSuccess, t = {} }) {
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [networkRetryState, setNetworkRetryState] = useState(false);
  const [idempotencyKey] = useState(() => makeIdempotencyKey());
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [nickname, setNickname] = useState(user?.name || user?.username || '');
  const [secondsRemaining, setSecondsRemaining] = useState(14400);

  const facility = item?.facility || {};
  const medicine = item?.medicine || {};

  useEffect(() => {
    if (!confirmedReservation) return;
    const expiryStr = confirmedReservation.expires_at || confirmedReservation.hold_expires_at;
    const updateRemaining = () => {
      const diff = expiryStr ? Math.max(0, Math.floor((new Date(expiryStr).getTime() - Date.now()) / 1000)) : 14400;
      setSecondsRemaining(diff);
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [confirmedReservation]);

  const formatCountdown = (totalSeconds) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, '0')}h : ${String(minutes).padStart(2, '0')}m : ${String(seconds).padStart(2, '0')}s`;
  };

  const handleConfirmReservation = async () => {
    setSubmitting(true);
    setError(null);
    setNetworkRetryState(false);
    try {
      const res = await apiClient.createReservation(
        facility.id,
        medicine.id,
        quantity,
        nickname,
        idempotencyKey
      );
      const r = res.reservation;
      if (!r || !r.pickup_code) {
        throw new Error('Reservation failed: invalid server response');
      }

      const secretLink = res.secret_link || r.secret_link || (r.access_secret ? `/r/${r.id}#${r.access_secret}` : null);
      const reservationData = {
        ...r,
        code: r.code || r.pickup_code,
        pickup_code: r.pickup_code || r.code,
        access_secret: r.access_secret || null,
        secret_link: secretLink,
        facility_id: r.facility_id || facility.id,
        facility_name: r.facility_name || facility.name,
        facility_address: r.facility_address || facility.address,
        facility_phone: r.facility_phone || facility.phone,
        today_hours: r.today_hours || item?.today_hours || facility.today_hours,
        medicine_id: r.medicine_id || medicine.id,
        medicine_name: r.medicine_name || medicine.brand_name,
        generic_name: r.generic_name || medicine.generic_name,
        requires_prescription: r.requires_prescription ?? Boolean(medicine.requires_prescription),
        expires_at: r.expires_at || r.hold_expires_at,
        hold_expires_at: r.hold_expires_at || r.expires_at,
        quantity: r.quantity || quantity
      };

      setConfirmedReservation(reservationData);

      // Save hold + secret locally without exposing plaintext secret on server DB
      try {
        const existingHolds = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]')
          .filter(h => h.id !== reservationData.id);
        existingHolds.unshift(reservationData);
        localStorage.setItem('swasthya_active_holds', JSON.stringify(existingHolds));
      } catch {}

      if (onSuccess) onSuccess(reservationData);
    } catch (err) {
      if (err?.isNetworkError) {
        setNetworkRetryState(true);
        setError('Connection interrupted before confirmation arrived. Check hold status with the same safe key before creating another hold.');
      } else {
        setError(getTranslatedErrorMessage(err, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelCreatedHold = async () => {
    if (!confirmedReservation?.id) return;
    setCancelling(true);
    try {
      await apiClient.cancelReservation(confirmedReservation.id, confirmedReservation.access_secret);
      const updated = { ...confirmedReservation, status: 'cancelled' };
      setConfirmedReservation(updated);
      try {
        const existing = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
        localStorage.setItem('swasthya_active_holds', JSON.stringify(
          existing.map(h => h.id === updated.id ? { ...h, status: 'cancelled' } : h)
        ));
      } catch {}
    } catch (err) {
      setError(getTranslatedErrorMessage(err, t));
    } finally {
      setCancelling(false);
    }
  };

  const copyText = (value, type) => {
    if (!navigator.clipboard || !value) return;
    navigator.clipboard.writeText(value);
    if (type === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const shareUrl = confirmedReservation?.secret_link
    ? `${window.location.origin}${confirmedReservation.secret_link}`
    : null;

  const collectByLocal = confirmedReservation?.expires_at
    ? new Date(confirmedReservation.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  const closingLocal = confirmedReservation?.closing_at
    ? new Date(confirmedReservation.closing_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={confirmedReservation ? 'Hold Confirmation Pass' : 'Reserve Medicine'}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px'
      }}
    >
      <div style={{
        background: '#ffffff',
        borderRadius: '24px',
        width: '100%',
        maxWidth: '540px',
        maxHeight: '92vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        border: '1px solid #e2e8f0'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: confirmedReservation ? '#064e3b' : '#ffffff',
          color: confirmedReservation ? '#ffffff' : '#0f172a'
        }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: confirmedReservation ? '#a7f3d0' : '#059669' }}>
              {confirmedReservation
                ? (confirmedReservation.status === 'cancelled'
                  ? 'Cancelled Hold'
                  : confirmedReservation.status === 'confirmed'
                  ? '✓ Confirmed Hold Pass'
                  : '⏳ Pending Pharmacy Confirmation')
                : (t?.res_4hr_hold || '4-Hour Digital Hold')}
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, margin: '2px 0 0 0' }}>
              {confirmedReservation ? (t?.res_success_title || 'Medicine Hold Ready') : (t?.res_reserve_title || 'Reserve at Nearby Pharmacy')}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            style={{
              background: confirmedReservation ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: confirmedReservation ? '#ffffff' : '#64748b'
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '24px' }}>
          {error && (
            <div role="alert" style={{
              background: '#fef2f2',
              color: '#b91c1c',
              border: '1px solid #fecaca',
              padding: '12px 14px',
              borderRadius: '12px',
              fontSize: '13px',
              marginBottom: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <div>{error}</div>
              </div>
              {networkRetryState && (
                <button
                  type="button"
                  onClick={handleConfirmReservation}
                  className="btn-secondary"
                  style={{ alignSelf: 'flex-start', padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
                >
                  <RefreshCw size={13} /> Check Status / Retry Safely
                </button>
              )}
            </div>
          )}

          {!confirmedReservation ? (
            <div>
              {/* Medicine & Pharmacy Card */}
              <div style={{
                background: '#f8fafc',
                border: '1.5px solid #e2e8f0',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '16px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div>
                    <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      {medicine.brand_name || 'Selected Medicine'} {medicine.strength ? `(${medicine.strength})` : ''}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {medicine.generic_name} • {medicine.composition} • {medicine.form || 'tablet'}
                    </div>
                  </div>
                  {(item?.unit_price !== undefined && item?.unit_price !== null) && (
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '16px', fontWeight: 800, color: '#059669' }}>
                        {item.unit_price === 0 ? 'Free / ₹0' : `₹${item.unit_price}`}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{medicine.pack_size || '10 units'}</div>
                    </div>
                  )}
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px', marginTop: '10px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                    {facility.name || 'Pharmacy'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    {facility.address || 'Bengaluru'}
                  </div>
                  {(item?.today_hours || facility.today_hours) && (
                    <div style={{ fontSize: '12px', color: '#0f766e', fontWeight: 600, marginTop: '4px' }}>
                      <Clock size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> Today&apos;s Hours: {item?.today_hours || facility.today_hours}
                    </div>
                  )}
                </div>
              </div>

              {medicine.requires_prescription && (
                <div style={{
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  color: '#9a3412',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <FileText size={16} />
                  <span>Prescription reminder: Carry your valid doctor&apos;s prescription to the counter.</span>
                </div>
              )}

              {/* Quantity Selector */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  {t?.res_qty_label || 'Quantity to Reserve:'}
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {[1, 2, 3, 5].map(qty => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setQuantity(qty)}
                      style={{
                        padding: '8px 14px',
                        minHeight: '40px',
                        borderRadius: '10px',
                        border: quantity === qty ? '2px solid #059669' : '1.5px solid #cbd5e1',
                        background: quantity === qty ? '#ecfdf5' : '#ffffff',
                        color: quantity === qty ? '#065f46' : '#475569',
                        fontWeight: 800,
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      {qty} {qty === 1 ? (t?.res_strip_single || 'Unit') : (t?.res_strip_plural || 'Units')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Minimal Nickname Only */}
              <div style={{ marginBottom: '18px', background: '#f0fdf4', padding: '12px 14px', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
                <label htmlFor="res-nickname-input" style={{ fontSize: '12px', fontWeight: 800, color: '#166534', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={14} />
                  <span>{t?.res_customer_details || 'Pickup Nickname (Optional — No phone number needed)'}</span>
                </label>
                <input
                  id="res-nickname-input"
                  type="text"
                  maxLength={40}
                  placeholder={t?.res_name_placeholder || 'Optional nickname for pickup'}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: '#ffffff',
                    border: '1px solid #86efac',
                    borderRadius: '8px',
                    fontSize: '13px'
                  }}
                />
              </div>

              <div style={{
                background: '#eff6ff',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid #bfdbfe',
                marginBottom: '18px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                fontSize: '12px',
                color: '#1e40af'
              }}>
                <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  Hold lasts up to 4 hours or until today&apos;s pharmacy closing time (whichever comes first). Pay at the pharmacy counter.
                </div>
              </div>

              <button
                type="button"
                onClick={handleConfirmReservation}
                disabled={submitting}
                className="btn-primary"
                style={{
                  width: '100%',
                  borderRadius: '14px',
                  padding: '14px',
                  fontSize: '15px',
                  minHeight: '48px'
                }}
              >
                <Ticket size={18} />
                <span>{submitting ? (t?.res_generating || 'Locking Hold Pass...') : (t?.res_confirm_btn || 'Confirm Free Hold Pass')}</span>
              </button>
            </div>
          ) : (
            /* CONFIRMATION PASS SCREEN */
            <div>
              <div style={{
                background: confirmedReservation.status === 'cancelled'
                  ? '#fef2f2'
                  : 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
                border: `2px solid ${confirmedReservation.status === 'cancelled' ? '#fecaca' : '#10b981'}`,
                borderRadius: '20px',
                padding: '22px',
                textAlign: 'center',
                marginBottom: '16px'
              }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#065f46', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  {t?.res_show_code || 'Screenshot or show this code at the counter'}
                </div>

                <div data-testid="pickup-code-display" style={{
                  fontSize: '48px',
                  fontWeight: 900,
                  letterSpacing: '8px',
                  color: '#064e3b',
                  margin: '10px 0',
                  fontFamily: 'monospace'
                }}>
                  {confirmedReservation.code || confirmedReservation.pickup_code}
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => copyText(confirmedReservation.code || confirmedReservation.pickup_code, 'code')}
                    className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px', minHeight: '34px' }}
                  >
                    {copiedCode ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                    <span>{copiedCode ? 'Copied Code!' : 'Copy Code'}</span>
                  </button>

                  {shareUrl && (
                    <button
                      type="button"
                      onClick={() => copyText(shareUrl, 'link')}
                      className="btn-secondary"
                      style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px', minHeight: '34px' }}
                    >
                      {copiedLink ? <Check size={13} color="#059669" /> : <Link2 size={13} />}
                      <span>{copiedLink ? 'Link Copied!' : 'Copy Private Pass Link'}</span>
                    </button>
                  )}
                </div>

                <div style={{
                  marginTop: '14px',
                  padding: '8px 14px',
                  background: '#ffffff',
                  borderRadius: '10px',
                  display: 'inline-flex',
                  flexDirection: 'column',
                  gap: '2px',
                  border: '1px solid #a7f3d0'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#065f46' }}>
                    <Clock size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Collect by <strong>{collectByLocal}</strong> ({formatCountdown(secondsRemaining)} left)
                  </div>
                  <div style={{ fontSize: '11px', color: '#475569' }}>
                    Pharmacy hours today: {confirmedReservation.today_hours || 'See store'}{closingLocal ? ` (closes ${closingLocal})` : ''}
                  </div>
                </div>
              </div>

              {shareUrl && (
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  marginBottom: '14px',
                  fontSize: '11px',
                  color: '#334155',
                  wordBreak: 'break-all'
                }}>
                  <strong>Bookmark / Open on another device:</strong>{' '}
                  <a href={confirmedReservation.secret_link} data-testid="secret-pass-link" style={{ color: '#0f766e', fontWeight: 700 }}>
                    {shareUrl}
                  </a>
                </div>
              )}

              {confirmedReservation.requires_prescription && (
                <div style={{
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  color: '#9a3412',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  marginBottom: '14px'
                }}>
                  Prescription Required: Bring your doctor&apos;s prescription when collecting.
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${facility.latitude || 12.9298},${facility.longitude || 77.5838}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                  style={{ borderRadius: '10px', padding: '10px', fontSize: '12px', minHeight: '42px' }}
                >
                  <Navigation size={14} /> <span>Directions</span>
                </a>

                {confirmedReservation.facility_phone && (
                  <a
                    href={`tel:${confirmedReservation.facility_phone}`}
                    className="btn-secondary"
                    style={{ borderRadius: '10px', padding: '10px', fontSize: '12px', minHeight: '42px' }}
                  >
                    <Phone size={14} /> <span>Call pharmacy</span>
                  </a>
                )}
              </div>

              {confirmedReservation.status !== 'cancelled' && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancelCreatedHold}
                  style={{
                    width: '100%',
                    background: '#fef2f2',
                    color: '#b91c1c',
                    border: '1px solid #fecaca',
                    borderRadius: '10px',
                    padding: '10px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    marginBottom: '10px',
                    minHeight: '42px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <XCircle size={15} />
                  <span>{cancelling ? 'Cancelling...' : 'Cancel Hold'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                style={{
                  width: '100%',
                  background: '#0f172a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '12px',
                  fontSize: '14px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  minHeight: '44px'
                }}
              >
                {t?.res_done_btn || 'Done • View My Active Holds'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
