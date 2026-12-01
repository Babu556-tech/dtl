import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import {
  X, Clock, ShieldCheck, AlertCircle,
  Navigation, Phone, Ticket, Copy, Check, User
} from 'lucide-react';

export default function ReservationModal({ item, user, onUserLogin, onClose, onSuccess, t = {} }) {
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [copied, setCopied] = useState(false);

  // Patient details for pickup
  const [patientName, setPatientName] = useState(user?.name || user?.username || '');
  const [patientPhone, setPatientPhone] = useState(user?.phone || '');

  // Live countdown timer state (4 hours in seconds = 14400)
  const [secondsRemaining, setSecondsRemaining] = useState(14400);

  const facility = item?.facility || {};
  const medicine = item?.medicine || {};
  const rawPrice = item?.inventory?.unit_price ?? item?.unit_price ?? medicine?.price ?? null;
  const unitPrice = (rawPrice !== null && rawPrice !== undefined && !Number.isNaN(Number(rawPrice))) ? Number(rawPrice) : null;
  const totalAmount = unitPrice !== null ? Number((unitPrice * Math.max(1, Number(quantity) || 1)).toFixed(2)) : null;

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

  const formatPrice = (val) => {
    if (val === null || val === undefined) return 'Price at counter';
    if (val === 0) return 'Free (₹0)';
    return `₹${val}`;
  };

  const handleConfirmReservation = async () => {
    const cleanQty = Math.max(1, Math.min(100, parseInt(quantity, 10) || 1));
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.createReservation(facility.id, medicine.id, cleanQty, {
        name: patientName.trim() || user?.name || 'Walk-in Patient',
        phone: patientPhone.trim() || user?.phone || ''
      });
      const r = res.reservation || {};

      const finalCode = r.pickup_code || r.code;
      const expiry = r.expires_at || r.hold_expires_at || new Date(Date.now() + 4 * 3600000).toISOString();

      const reservationData = {
        ...r,
        code: finalCode,
        pickup_code: finalCode,
        facility_id: facility.id || r.facility_id,
        facility_name: facility.name || r.facility_name,
        facility_address: facility.address || r.facility_address,
        facility_phone: facility.phone || r.facility_phone,
        facility_lat: facility.latitude,
        facility_lng: facility.longitude,
        medicine_name: medicine.brand_name || r.medicine_name,
        generic_name: medicine.generic_name || r.generic_name,
        unit_price: r.unit_price ?? unitPrice,
        total_amount: r.total_amount ?? (unitPrice !== null ? Number((unitPrice * cleanQty).toFixed(2)) : null),
        expires_at: expiry,
        hold_expires_at: expiry,
        quantity: cleanQty
      };

      setSecondsRemaining(Math.max(0, Math.floor((new Date(expiry).getTime() - Date.now()) / 1000)));
      setConfirmedReservation(reservationData);

      try {
        const existingHolds = JSON.parse(localStorage.getItem('swasthya_active_holds') || '[]');
        existingHolds.unshift(reservationData);
        localStorage.setItem('swasthya_active_holds', JSON.stringify(existingHolds));
      } catch {}

      onSuccess?.(reservationData);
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
      top: 0, left: 0, right: 0, bottom: 0,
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
        borderRadius: '20px',
        width: '100%',
        maxWidth: '520px',
        maxHeight: '92vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        border: '1px solid #e2e8f0'
      }}>
        {/* Header */}
        <div style={{
          padding: '18px 24px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: confirmedReservation ? '#064e3b' : '#ffffff',
          color: confirmedReservation ? '#ffffff' : '#0f172a'
        }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: confirmedReservation ? '#a7f3d0' : '#0f766e' }}>
              {confirmedReservation ? '✓ Active Reservation Pass' : '4-Hour Digital Hold'}
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, margin: '2px 0 0 0' }}>
              {confirmedReservation ? 'Medicine Reserved Successfully!' : 'Reserve at Facility'}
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

        <div style={{ padding: '22px 24px' }}>
          {error && (
            <div style={{
              background: '#fef2f2',
              color: '#991b1b',
              border: '1px solid #fecaca',
              padding: '12px 14px',
              borderRadius: '10px',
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

          {!confirmedReservation ? (
            <div>
              {/* Medicine & Facility Summary */}
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                padding: '16px',
                marginBottom: '18px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div>
                    <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      {medicine.brand_name || 'Selected Medicine'}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {medicine.generic_name} {medicine.composition ? `• ${medicine.composition}` : ''}
                    </div>
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f766e' }}>
                    {formatPrice(unitPrice)} <span style={{ fontSize: '11px', fontWeight: 500, color: '#64748b' }}>/ unit</span>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px', marginTop: '10px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                    🏥 {facility.name || 'Healthcare Facility'}
                  </div>
                  {facility.address && (
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {facility.address}
                    </div>
                  )}
                  {item?.distance_km !== undefined && (
                    <div style={{ fontSize: '11px', color: '#0284c7', fontWeight: 700, marginTop: '4px' }}>
                      📍 {item.distance_km} km away
                    </div>
                  )}
                </div>
              </div>

              {/* Quantity & Total Amount */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  Quantity to Reserve (Units / Strips):
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                  {[1, 2, 3, 5].map(qty => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setQuantity(qty)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: '8px',
                        border: Number(quantity) === qty ? '2px solid #0f766e' : '1px solid #cbd5e1',
                        background: Number(quantity) === qty ? '#f0fdfa' : '#ffffff',
                        color: Number(quantity) === qty ? '#0f766e' : '#475569',
                        fontWeight: 700,
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      {qty}
                    </button>
                  ))}
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="Custom"
                    style={{
                      width: '80px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 700,
                      textAlign: 'center'
                    }}
                  />
                </div>

                {/* Live Total Payable Amount Box */}
                <div style={{
                  marginTop: '12px',
                  padding: '10px 14px',
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '13px'
                }}>
                  <span style={{ fontWeight: 600, color: '#115e59' }}>
                    Estimated Counter Amount ({Math.max(1, Number(quantity) || 1)} unit{Number(quantity) > 1 ? 's' : ''}):
                  </span>
                  <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f766e' }}>
                    {totalAmount !== null ? (totalAmount === 0 ? 'Free (₹0)' : `₹${totalAmount}`) : 'Pay at Counter'}
                  </span>
                </div>
              </div>

              {/* Patient Details */}
              <div style={{ marginBottom: '18px', background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={14} color="#0f766e" />
                  <span>Pickup Contact Details</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <input
                    type="text"
                    placeholder="Your Name"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="input-field"
                  />
                  <input
                    type="tel"
                    placeholder="Mobile Phone (Optional)"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              {/* Assurance */}
              <div style={{
                background: '#eff6ff',
                padding: '12px 14px',
                borderRadius: '10px',
                border: '1px solid #bfdbfe',
                marginBottom: '18px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px'
              }}>
                <ShieldCheck size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '12px', color: '#1e40af', lineHeight: 1.5 }}>
                  Holds stock for <strong>4 hours</strong> while you travel. Pay in cash or UPI directly at the facility counter.
                </div>
              </div>

              <button
                type="button"
                onClick={handleConfirmReservation}
                disabled={submitting}
                className="btn-primary"
                style={{ width: '100%', padding: '12px', fontSize: '15px' }}
              >
                <Ticket size={18} />
                <span>{submitting ? 'Generating Pass...' : 'Confirm 4-Hour Hold Pass'}</span>
              </button>
            </div>
          ) : (
            <div>
              {/* 6-Digit Code Card */}
              <div style={{
                background: '#ecfdf5',
                border: '2px solid #10b981',
                borderRadius: '16px',
                padding: '22px',
                textAlign: 'center',
                marginBottom: '18px'
              }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#065f46', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Show this code at the counter
                </div>

                <div style={{
                  fontSize: '42px',
                  fontWeight: 900,
                  letterSpacing: '8px',
                  color: '#064e3b',
                  margin: '10px 0 8px',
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
                  <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                </button>

                <div style={{
                  marginTop: '14px',
                  padding: '7px 12px',
                  background: '#ffffff',
                  borderRadius: '10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  border: '1px solid #a7f3d0'
                }}>
                  <Clock size={15} color="#059669" />
                  <span style={{ fontSize: '13px', fontWeight: 800, color: '#065f46' }}>
                    Valid for: {formatCountdown(secondsRemaining)}
                  </span>
                </div>
              </div>

              <div style={{
                background: '#f8fafc',
                borderRadius: '12px',
                padding: '14px 16px',
                border: '1px solid #e2e8f0',
                marginBottom: '18px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                    {confirmedReservation.medicine_name || medicine.brand_name} ({confirmedReservation.quantity} unit{confirmedReservation.quantity > 1 ? 's' : ''})
                  </span>
                  <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f766e' }}>
                    {confirmedReservation.total_amount !== null && confirmedReservation.total_amount !== undefined
                      ? (confirmedReservation.total_amount === 0 ? 'Free (₹0)' : `₹${confirmedReservation.total_amount}`)
                      : 'Pay at Counter'}
                  </span>
                </div>

                <div style={{ fontSize: '12px', color: '#475569', marginBottom: '12px' }}>
                  {confirmedReservation.facility_name || facility.name}
                  {(confirmedReservation.facility_address || facility.address) ? ` • ${confirmedReservation.facility_address || facility.address}` : ''}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  {facility.latitude && facility.longitude && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${facility.latitude},${facility.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary"
                      style={{ flex: 1, padding: '8px 12px', fontSize: '12px' }}
                    >
                      <Navigation size={14} />
                      <span>Directions</span>
                    </a>
                  )}

                  {facility.phone && (
                    <a
                      href={`tel:${facility.phone}`}
                      className="btn-secondary"
                      style={{ flex: 1, padding: '8px 12px', fontSize: '12px' }}
                    >
                      <Phone size={14} />
                      <span>Call Facility</span>
                    </a>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                style={{
                  width: '100%',
                  background: '#0f172a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '11px',
                  fontSize: '14px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
