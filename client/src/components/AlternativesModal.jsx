import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import { X, AlertTriangle, MapPin, Bell, ArrowRight, ShieldCheck } from 'lucide-react';

export default function AlternativesModal({ medicine, userLocation, onClose, onReserve, t }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [alertSubscribed, setAlertSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    async function fetchAlternatives() {
      if (!medicine?.id) return;
      setLoading(true);
      try {
        const res = await apiClient.getAlternatives(
          medicine.id,
          userLocation?.latitude || 12.9716,
          userLocation?.longitude || 77.5946
        );
        setData(res);
      } catch (err) {
        console.error('Error fetching alternatives:', err);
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
      alert(err.message || 'Sign in to register stock alerts.');
    } finally {
      setSubscribing(false);
    }
  };

  const genericSubstitutes = data?.generic_substitutes || [];
  const sameMedicineLocations = data?.same_medicine_in_stock_elsewhere || [];
  const queriedMed = data?.searched_medicine || medicine;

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
      zIndex: 1100,
      padding: '16px'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '20px',
        maxWidth: '680px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        position: 'relative'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          background: '#f8fafc'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0f766e', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase' }}>
              <ShieldCheck size={15} /> Generic Salt &amp; Nearby Stock Check
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
              {queriedMed?.brand_name} {queriedMed?.strength ? `(${queriedMed.strength})` : ''}
            </h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
              Composition: <strong>{queriedMed?.composition || queriedMed?.generic_name}</strong>
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: '#e2e8f0',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#475569'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '24px' }}>
          {/* Stock Alert Quick Action */}
          <div style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '14px',
            padding: '14px 18px',
            marginBottom: '22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                background: '#2563eb',
                color: 'white',
                borderRadius: '50%',
                width: '34px',
                height: '34px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Bell size={16} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e3a8a' }}>
                  {alertSubscribed ? 'Alert Registered!' : 'Back-in-Stock Alert'}
                </div>
                <div style={{ fontSize: '12px', color: '#2563eb' }}>
                  {alertSubscribed ? 'You will be notified when restocked.' : 'Get notified when nearby facilities update stock.'}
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
                  padding: '8px 14px',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {subscribing ? 'Saving...' : 'Notify Me'}
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
              Checking identical composition alternatives across registered facilities...
            </div>
          ) : (
            <>
              {/* Section 1: Generic Equivalents */}
              <div style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <ShieldCheck size={18} color="#059669" />
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                    {t?.generic_substitutes_title || 'Same Salt / Generic Equivalents in Stock'}
                  </h3>
                </div>

                {genericSubstitutes.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {genericSubstitutes.map((alt, idx) => (
                      <div
                        key={alt.inventory_id || idx}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '14px 16px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          background: alt.facility_type === 'jan_aushadhi' ? '#f0fdf4' : '#ffffff'
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>
                              {alt.brand_name}
                            </span>
                            {alt.facility_type === 'jan_aushadhi' && (
                              <span style={{
                                background: '#dcfce7',
                                color: '#15803d',
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '12px'
                              }}>
                                Jan Aushadhi Generic
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                            Available at: <strong>{alt.facility_name}</strong> ({alt.distance_km} km away)
                          </div>
                          <div style={{ fontSize: '12px', color: '#059669', marginTop: '4px', fontWeight: 600 }}>
                            ✓ {alt.status === 'low' ? 'Low Stock' : 'In Stock'} {alt.quantity !== null ? `(${alt.quantity} units)` : ''}
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            onClose();
                            onReserve && onReserve({
                              facility: {
                                id: alt.facility_id,
                                name: alt.facility_name,
                                address: alt.facility_address,
                                phone: alt.phone,
                                type: alt.facility_type
                              },
                              medicine: {
                                id: alt.medicine_id,
                                brand_name: alt.brand_name,
                                generic_name: alt.generic_name,
                                composition: alt.composition,
                                strength: alt.strength,
                                form: alt.form
                              },
                              distance_km: alt.distance_km
                            });
                          }}
                          className="btn-primary"
                          style={{ padding: '8px 14px', fontSize: '12px' }}
                        >
                          <span>Lock Hold</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '10px', fontSize: '13px', color: '#64748b' }}>
                    No generic alternatives currently stocked at other registered facilities.
                  </div>
                )}
              </div>

              {/* Section 2: Same Exact Medicine Elsewhere */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <MapPin size={18} color="#0284c7" />
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                    {t?.nearest_stock_title || 'Facilities With Exact Same Medicine'}
                  </h3>
                </div>

                {sameMedicineLocations.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {sameMedicineLocations.map((fac, idx) => (
                      <div
                        key={fac.inventory_id || idx}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '14px 16px',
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
                            {fac.facility_address} • <strong>{fac.distance_km} km away</strong>
                          </div>
                          <div style={{ fontSize: '12px', color: '#059669', marginTop: '4px', fontWeight: 600 }}>
                            ✓ {fac.status === 'low' ? 'Low Stock' : 'In Stock'} ({fac.quantity !== null ? `${fac.quantity} available` : 'Available'})
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            onClose();
                            onReserve && onReserve({
                              facility: {
                                id: fac.facility_id,
                                name: fac.facility_name,
                                address: fac.facility_address,
                                phone: fac.phone,
                                type: fac.facility_type
                              },
                              medicine: queriedMed,
                              distance_km: fac.distance_km
                            });
                          }}
                          className="btn-primary"
                          style={{ padding: '8px 14px', fontSize: '12px' }}
                        >
                          Hold &amp; Navigate
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '10px', fontSize: '13px', color: '#64748b' }}>
                    No other facilities currently report this exact medicine in stock.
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
