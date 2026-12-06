import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import {
  X, Clock, ShieldCheck, CheckCircle2, AlertCircle,
  Navigation, Phone, Ticket, Copy, Check, ArrowRight, User
} from 'lucide-react';

export default function ReservationModal({ item, user, onUserLogin, onClose, onSuccess, t = {} }) {
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [copied, setCopied] = useState(false);

  // Guest details for frictionless hold
  const [patientName, setPatientName] = useState(user?.name || user?.username || 'Citizen');
  const [patientPhone, setPatientPhone] = useState(user?.phone || '');

  // Live countdown timer state (4 hours in seconds = 14400)
  const [secondsRemaining, setSecondsRemaining] = useState(14400);

  const facility = item?.facility || {};
  const medicine = item?.medicine || {};

  useEffect(() => {
    let timer;
    if (confirmedReservation) {
      timer = setInterval(() => {
        setSecondsRemaining(prev => Math.max(0, prev - 1));
      }, 1000);
    }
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
    try {
      // 1. If not authenticated, ensure guest patient session
      if (!apiClient.getToken()) {
        const guestUser = {
          id: 'usr-guest-' + Date.now().toString().slice(-6),
          username: `guest_${Date.now().toString().slice(-4)}`,
          name: patientName.trim() || 'Guest Citizen',
          role: 'patient',
          phone: patientPhone.trim() || '+919800000000'
        };
        apiClient.setUser(guestUser);
        if (onUserLogin) onUserLogin(guestUser);
      }

      // 2. Call backend reservation endpoint
      const res = await apiClient.createReservation(facility.id, medicine.id, quantity);
      const r = res.reservation || {};

      const finalCode = r.pickup_code || r.code || Math.floor(100000 + Math.random() * 900000).toString();
      const expiry = r.expires_at || r.hold_expires_at || new Date(Date.now() + 4 * 3600000).toISOString();

      const reservationData = {
        ...r,
        code: finalCode,
        pickup_code: finalCode,
        facility_name: facility.name || r.facility_name,
        facility_address: facility.address || r.facility_address,
        facility_phone: facility.phone || r.facility_phone,
        medicine_name: medicine.brand_name || r.medicine_name,
        generic_name: medicine.generic_name || r.generic_name,
        expires_at: expiry,
        hold_expires_at: expiry,
        quantity
      };

      setConfirmedReservation(reservationData);

      // Save to localStorage so patient can see their active hold anytime
      try {
        const existingHolds = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
        existingHolds.unshift(reservationData);
        localStorage.setItem('swasthya_active_holds', JSON.stringify(existingHolds));
      } catch (e) {}

      if (onSuccess) onSuccess(reservationData);
    } catch (err) {
      console.error('Reservation error:', err);
      setError(err.message || 'Failed to place reservation hold. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '16px'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '24px',
        width: '100%',
        maxWidth: '520px',
        maxHeight: '92vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        border: '1px solid #e2e8f0',
        fontFamily: "'Public Sans', -apple-system, sans-serif"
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
              {confirmedReservation ? (t?.res_active_pass || '✓ Active Reservation Pass') : (t?.res_4hr_hold || '4-Hour Digital Hold')}
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, margin: '2px 0 0 0' }}>
              {confirmedReservation ? (t?.res_success_title || 'Medicine Reserved Successfully!') : (t?.res_reserve_title || 'Reserve at Nearby Pharmacy')}
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              background: confirmedReservation ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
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

        {/* Content */}
        <div style={{ padding: '24px' }}>
          {error && (
            <div style={{
              background: '#fef2f2',
              color: '#b91c1c',
              border: '1px solid #fecaca',
              padding: '12px 14px',
              borderRadius: '12px',
              fontSize: '13px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <div>{error}</div>
            </div>
          )}

          {/* SCREEN 1: PRE-CONFIRMATION / BOOKING DETAILS */}
          {!confirmedReservation ? (
            <div>
              {/* Medicine & Pharmacy Card */}
              <div style={{
                background: '#f8fafc',
                border: '1.5px solid #e2e8f0',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div>
                    <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      {medicine.brand_name || 'Selected Medicine'}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {medicine.generic_name} • {medicine.composition || medicine.strength}
                    </div>
                  </div>
                  {medicine.price && (
                    <div style={{ fontSize: '16px', fontWeight: 800, color: '#059669' }}>
                      ₹{medicine.price}
                    </div>
                  )}
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px', marginTop: '10px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                    🏪 {facility.name || 'Neighborhood Pharmacy'}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    {facility.address || 'Bengaluru'}
                  </div>
                  {item?.distance_km !== undefined && (
                    <div style={{ fontSize: '11px', color: '#0284c7', fontWeight: 700, marginTop: '4px' }}>
                      📍 {item.distance_km} {t?.km_away || 'km away'}
                    </div>
                  )}
                </div>
              </div>

              {/* Quantity Selector */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  {t?.res_qty_label || 'Quantity to Reserve:'}
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {[1, 2, 3, 5].map(qty => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setQuantity(qty)}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '10px',
                        border: quantity === qty ? '2px solid #059669' : '1.5px solid #cbd5e1',
                        background: quantity === qty ? '#ecfdf5' : '#ffffff',
                        color: quantity === qty ? '#065f46' : '#475569',
                        fontWeight: 800,
                        fontSize: '13px',
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                    >
                      {qty} {qty === 1 ? (t?.res_strip_single || 'Strip / Unit') : (t?.res_strip_plural || 'Strips')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Patient Quick Name / Phone (Zero Friction) */}
              <div style={{ marginBottom: '20px', background: '#f0fdf4', padding: '14px', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#166534', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={14} />
                  <span>{t?.res_customer_details || 'Customer Details for Store Pickup'}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <input
                      type="text"
                      placeholder={t?.res_name_placeholder || 'Your Name'}
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: '#ffffff',
                        border: '1px solid #86efac',
                        borderRadius: '8px',
                        fontSize: '12px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                  <div>
                    <input
                      type="tel"
                      placeholder={t?.res_phone_placeholder || 'Mobile Phone (for SMS)'}
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: '#ffffff',
                        border: '1px solid #86efac',
                        borderRadius: '8px',
                        fontSize: '12px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Concurrency Lock Assurance */}
              <div style={{
                background: '#eff6ff',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid #bfdbfe',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px'
              }}>
                <ShieldCheck size={20} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '12px', color: '#1e40af', lineHeight: 1.5 }}>
                  <strong>{t?.res_guarantee_title || 'Zero-Friction Guarantee:'}</strong> {t?.res_guarantee_body || '1-Click reserves this stock for 4 hours. The pharmacy cannot sell this unit to walk-in buyers while you are in transit. Pay in cash or UPI at the counter.'}
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={handleConfirmReservation}
                disabled={submitting}
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '14px',
                  padding: '14px',
                  fontSize: '15px',
                  fontWeight: 800,
                  cursor: submitting ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(5, 150, 105, 0.35)',
                  transition: 'all 0.2s'
                }}
              >
                <Ticket size={18} />
                <span>{submitting ? (t?.res_generating || 'Generating 6-Digit Pass...') : (t?.res_confirm_btn || 'Confirm 4-Hour Hold Pass (Free)')}</span>
              </button>
            </div>
          ) : (
            /* SCREEN 2: ACTIVE 6-DIGIT HOLD PASS WITH LIVE COUNTDOWN */
            <div>
              {/* Giant 6-Digit Pickup Pass Card */}
              <div style={{
                background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
                border: '2px solid #10b981',
                borderRadius: '20px',
                padding: '24px',
                textAlign: 'center',
                marginBottom: '20px',
                position: 'relative'
              }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#065f46', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  {t?.res_show_code || 'Show this code at the pharmacy counter'}
                </div>

                {/* 6-Digit Code */}
                <div style={{
                  fontSize: '44px',
                  fontWeight: 900,
                  letterSpacing: '8px',
                  color: '#064e3b',
                  margin: '12px 0 8px',
                  fontFamily: 'monospace'
                }}>
                  {confirmedReservation.code || confirmedReservation.pickup_code}
                </div>

                <button
                  onClick={() => handleCopyCode(confirmedReservation.code || confirmedReservation.pickup_code)}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #10b981',
                    borderRadius: '8px',
                    padding: '4px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#065f46',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {copied ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                  <span>{copied ? (t?.res_copied || 'Copied to Clipboard!') : (t?.res_copy_code || 'Copy Code')}</span>
                </button>

                {/* Live Countdown */}
                <div style={{
                  marginTop: '16px',
                  padding: '8px 14px',
                  background: '#ffffff',
                  borderRadius: '12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  border: '1px solid #a7f3d0'
                }}>
                  <Clock size={16} color="#059669" />
                  <span style={{ fontSize: '13px', fontWeight: 800, color: '#065f46' }}>
                    {t?.res_valid_for || 'Valid for:'} {formatCountdown(secondsRemaining)}
                  </span>
                </div>
              </div>

              {/* Medicine & Store Details */}
              <div style={{
                background: '#f8fafc',
                borderRadius: '14px',
                padding: '16px',
                border: '1px solid #e2e8f0',
                marginBottom: '20px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                    {confirmedReservation.medicine_name || medicine.brand_name} ({confirmedReservation.quantity} {t?.res_unit_word || 'unit'})
                  </span>
                  {medicine.price && (
                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#059669' }}>
                      ₹{medicine.price * (confirmedReservation.quantity || 1)}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '12px', color: '#475569', marginBottom: '12px' }}>
                  {confirmedReservation.facility_name || facility.name} • {confirmedReservation.facility_address || facility.address}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${facility.latitude || 12.9298},${facility.longitude || 77.5838}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      background: '#0284c7',
                      color: '#ffffff',
                      textDecoration: 'none',
                      borderRadius: '10px',
                      padding: '9px 12px',
                      fontSize: '12px',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <Navigation size={14} />
                    <span>{t?.res_google_maps || 'Google Maps'}</span>
                  </a>

                  {facility.phone && (
                    <a
                      href={`tel:${facility.phone}`}
                      style={{
                        background: '#f1f5f9',
                        color: '#334155',
                        textDecoration: 'none',
                        borderRadius: '10px',
                        padding: '9px 12px',
                        fontSize: '12px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        border: '1px solid #cbd5e1'
                      }}
                    >
                      <Phone size={14} />
                      <span>{t?.res_call_pharmacy || 'Call Pharmacy'}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Close Button */}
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
                  cursor: 'pointer'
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
