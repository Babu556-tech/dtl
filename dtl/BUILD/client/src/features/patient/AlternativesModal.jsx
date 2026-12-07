import React, { useState, useEffect } from 'react';
import { apiClient } from '../../shared/api';
import { X, AlertTriangle, Pill, MapPin, CheckCircle, Bell, ArrowRight, ShieldCheck } from 'lucide-react';

export default function AlternativesModal({ medicine, userLocation, onClose, onReserve, t }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [alertSubscribed, setAlertSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    async function fetchAlternatives() {
      if (!medicine?.id) return;
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.getAlternatives(
          medicine.id,
          userLocation?.latitude || 12.9298,
          userLocation?.longitude || 77.5838
        );
        setData(res);
      } catch (err) {
        console.error('Error fetching alternatives:', err);
        setError(err.message || 'Could not load alternative medicines.');
      } finally {
        setLoading(false);
      }
    }
    fetchAlternatives();
  }, [medicine, userLocation]);

  const handleStockAlert = async () => {
    setSubscribing(true);
    try {
      await apiClient.subscribeAlert(medicine.id);
      setAlertSubscribed(true);
    } catch (err) {
      alert(err.message || 'Failed to set alert');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      backdropFilter: 'blur(6px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '16px'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '24px',
        maxWidth: '680px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        position: 'relative'
      }}>
        {/* Header */}
        <div style={{
          padding: '24px 28px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          background: 'linear-gradient(to right, #f8fafc, #f1f5f9)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#dc2626', fontWeight: 600, fontSize: '13px' }}>
              <AlertTriangle size={16} /> {t?.alt_out_of_stock || 'Out of Stock at Nearest Location'}
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
              {medicine?.brand_name} ({medicine?.strength})
            </h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
              {t?.alt_active_molecule || 'Active Molecule:'} <strong>{medicine?.composition}</strong>
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b'
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '24px 28px' }}>
          {/* Stock Alert Quick Action */}
          <div style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '16px',
            padding: '16px 20px',
            marginBottom: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                background: '#3b82f6',
                color: 'white',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Bell size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e3a8a' }}>
                  {alertSubscribed ? (t?.alt_alert_active || 'Alert Active!') : (t?.alt_alert_title || 'Notify When Back In Stock')}
                </div>
                <div style={{ fontSize: '12px', color: '#3b82f6' }}>
                  {alertSubscribed ? (t?.alt_alert_active_sub || 'We will send you an SMS as soon as stock arrives') : (t?.alt_alert_sub || 'Receive instant SMS when nearest facility restocks')}
                </div>
              </div>
            </div>
            {!alertSubscribed && (
              <button
                onClick={handleStockAlert}
                disabled={subscribing}
                style={{
                  background: '#2563eb',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer'
                }}
              >
                {subscribing ? (t?.alt_setting || 'Setting...') : (t?.alt_set_sms || 'Set SMS Alert')}
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
              {t?.alt_loading || 'Searching generic groups and nearest available stock...'}
            </div>
          ) : error ? (
            <div style={{ padding: '16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', color: '#b91c1c', fontSize: '13px' }}>
              {error}
            </div>
          ) : (
            <>
              {/* Mandatory Clinical Verification Banner */}
              <div style={{
                background: '#fffbeb',
                border: '1px solid #fde68a',
                color: '#92400e',
                borderRadius: '12px',
                padding: '12px 14px',
                fontSize: '12px',
                fontWeight: 700,
                marginBottom: '18px'
              }}>
                ⚠ {data?.pharmacist_note || 'Same ingredient, strength and form. Confirm with your pharmacist or prescriber.'}
              </div>

              {/* Section 1: Same Chemical Generic Substitutes (e.g. Jan Aushadhi) */}
              <div style={{ marginBottom: '28px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <ShieldCheck size={20} color="#059669" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    {t?.generic_substitutes_title || 'Generic Equivalents (Identical Formulation)'}
                  </h3>
                </div>

                {data?.generic_substitutes?.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {data.generic_substitutes.map((alt, idx) => (
                      <div
                        key={alt.inventory_id || `${alt.facility_id}-${alt.medicine_id}-${idx}`}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '16px',
                          padding: '16px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          background: alt.is_generic ? '#f0fdf4' : '#ffffff',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>
                              {alt.brand_name}
                            </span>
                            {alt.is_generic && (
                              <span style={{
                                background: '#dcfce7',
                                color: '#15803d',
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '12px'
                              }}>
                                {t?.alt_govt_subsidized || 'Jan Aushadhi (Govt Subsidized)'}
                              </span>
                            )}
                            {alt.freshness === 'stale' && (
                              <span style={{
                                background: '#fef3c7',
                                color: '#92400e',
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '12px'
                              }}>
                                ⚠ Stale (&gt;48h)
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                            {t?.alt_available_at || 'Available at:'} <strong>{alt.facility_name}</strong> ({alt.distance_km} {t?.km_away || 'km away'})
                          </div>
                          <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: alt.freshness === 'stale' ? '#b45309' : '#059669', marginTop: '4px', fontWeight: 600, flexWrap: 'wrap' }}>
                            <span>{alt.status === 'low' ? `▲ ${t?.status_low || 'Few Left'}` : `✓ ${t?.status_in_stock || 'In Stock'}`}</span>
                            <span>{alt.strength} • {alt.form}</span>
                            {alt.unit_price !== null && alt.unit_price !== undefined && (
                              <span>
                                {alt.unit_price === 0 ? (t?.free_price || 'Free / ₹0') : `₹${alt.unit_price}`}
                                {alt.price_per_unit !== null && alt.price_per_unit !== undefined && alt.unit_price > 0 ? ` (₹${alt.price_per_unit}/unit)` : ''}
                              </span>
                            )}
                            <span>⭐ {alt.reliability?.label || `Score ${alt.reliability_score || 90}%`}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={alt.availability_state !== 'reservable'}
                          onClick={() => {
                            onClose();
                            onReserve && onReserve({
                              facility: {
                                id: alt.facility_id,
                                name: alt.facility_name,
                                address: alt.facility_address,
                                phone: alt.phone,
                                today_hours: alt.today_hours,
                                latitude: alt.latitude,
                                longitude: alt.longitude
                              },
                              medicine: {
                                id: alt.medicine_id,
                                brand_name: alt.brand_name,
                                generic_name: alt.generic_name,
                                composition: alt.composition,
                                strength: alt.strength,
                                form: alt.form,
                                pack_size: alt.pack_size,
                                requires_prescription: alt.requires_prescription,
                                price: alt.unit_price,
                                price_per_unit: alt.price_per_unit
                              },
                              today_hours: alt.today_hours,
                              distance_km: alt.distance_km
                            });
                          }}
                          style={{
                            background: alt.availability_state === 'reservable' ? '#059669' : '#94a3b8',
                            color: 'white',
                            border: 'none',
                            padding: '10px 18px',
                            borderRadius: '12px',
                            fontWeight: 700,
                            fontSize: '13px',
                            cursor: alt.availability_state === 'reservable' ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}
                        >
                          {alt.availability_state === 'reservable' ? (t?.alt_reserve || 'Reserve') : 'Call Store'} <ArrowRight size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '12px', fontSize: '13px', color: '#64748b' }}>
                    {t?.alt_none_nearby || 'No alternative generic brands currently in stock nearby.'}
                  </div>
                )}
              </div>

              {/* Section 2: Nearest Facilities with Exact Same Medicine */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <MapPin size={20} color="#0284c7" />
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    {t?.nearest_stock_title || 'Nearest Facility With Exact Medicine'}
                  </h3>
                </div>

                {data?.same_medicine_in_stock_elsewhere?.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {data.same_medicine_in_stock_elsewhere.map((fac, idx) => (
                      <div
                        key={fac.inventory_id || `${fac.facility_id}-${idx}`}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '16px',
                          padding: '16px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          background: '#ffffff'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>
                            {fac.facility_name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                            {fac.facility_address} • <strong>{fac.distance_km} {t?.km_away || 'km away'}</strong>
                          </div>
                          <div style={{ fontSize: '12px', color: fac.freshness === 'stale' ? '#b45309' : '#059669', marginTop: '4px', fontWeight: 600 }}>
                            {fac.freshness === 'stale' ? '⚠ Stale (>48h) • ' : '✓ '}
                            {fac.status === 'low' ? (t?.status_low || 'Few Left') : (t?.status_in_stock || 'In Stock')} ({fac.quantity ? `${fac.quantity} ${t?.available_word || 'available'}` : (t?.available_word || 'Available')})
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={fac.availability_state !== 'reservable'}
                          onClick={() => {
                            onClose();
                            onReserve && onReserve({
                              facility: {
                                id: fac.facility_id,
                                name: fac.facility_name,
                                address: fac.facility_address,
                                phone: fac.phone,
                                today_hours: fac.today_hours,
                                latitude: fac.latitude,
                                longitude: fac.longitude
                              },
                              medicine: {
                                ...(data.searched_medicine || medicine),
                                price: fac.unit_price,
                                price_per_unit: fac.price_per_unit
                              },
                              today_hours: fac.today_hours,
                              distance_km: fac.distance_km
                            });
                          }}
                          style={{
                            background: fac.availability_state === 'reservable' ? '#0284c7' : '#94a3b8',
                            color: 'white',
                            border: 'none',
                            padding: '10px 18px',
                            borderRadius: '12px',
                            fontWeight: 700,
                            fontSize: '13px',
                            cursor: fac.availability_state === 'reservable' ? 'pointer' : 'not-allowed'
                          }}
                        >
                          {fac.availability_state === 'reservable' ? 'Hold & Navigate' : 'Call Store'}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '12px', fontSize: '13px', color: '#64748b' }}>
                    No other facilities within range currently have this exact brand in stock.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
