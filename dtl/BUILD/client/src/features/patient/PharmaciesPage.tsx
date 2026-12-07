import React, { useState, useEffect, Suspense, lazy } from 'react';
import { PhoneCall, Navigation, MapPin, ShieldCheck, Map as MapIcon } from 'lucide-react';
import { apiClient } from '../../services/api';
import { SkeletonList } from '../../components/SkeletonCard';
import type { LocationState } from '../../hooks/useLocationPreference';

const MapComponent = lazy(() => import('./MapComponent'));

export default function PharmaciesPage({ t, location }: { t: Record<string, string>; location: LocationState }) {
  const [facilities, setFacilities] = useState<any[]>([]);
  const [outsideRadius, setOutsideRadius] = useState(false);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [selectedMapFac, setSelectedMapFac] = useState<any>(null);
  const [routeTargetId, setRouteTargetId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiClient.getNearbyFacilities(location.lat, location.lng, 25, typeFilter || undefined)
      .then((res) => {
        setFacilities(res.facilities || []);
        setOutsideRadius(Boolean(res.outside_radius));
      })
      .catch(() => {
        setFacilities([]);
        setOutsideRadius(false);
      })
      .finally(() => setLoading(false));
  }, [location.lat, location.lng, typeFilter]);

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
            {t.nav_pharmacies || 'Verified Pharmacies'}
          </h1>
          <p style={{ fontSize: '13px', color: '#475569' }}>
            Showing administrator-verified pharmacies near {location.label}.
          </p>
        </div>

        <button type="button" onClick={() => setShowMap(v => !v)} className="btn-secondary">
          <MapIcon size={15} aria-hidden="true" />
          <span>{showMap ? 'Hide map' : 'Show map'}</span>
        </button>
      </header>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {[
          ['', 'All'],
          ['jan_aushadhi', 'Jan Aushadhi'],
          ['phc', 'PHC'],
          ['govt_hospital', 'Govt Hospital'],
          ['private_pharmacy', 'Private Pharmacy']
        ].map(([val, label]) => (
          <button
            key={val || 'all'}
            type="button"
            onClick={() => setTypeFilter(val)}
            className={typeFilter === val ? 'btn-primary' : 'btn-secondary'}
            style={{ minHeight: '38px', fontSize: '13px', padding: '6px 12px' }}
          >
            {label}
          </button>
        ))}
      </div>

      {showMap && (
        <div className="card-surface" style={{ padding: '12px' }}>
          <Suspense fallback={<div style={{ padding: '32px', textAlign: 'center', color: '#475569' }}>Loading map...</div>}>
            <MapComponent
              userLocation={{ latitude: location.lat, longitude: location.lng }}
              facilities={facilities}
              selectedFacility={selectedMapFac}
              showRoute={Boolean(selectedMapFac)}
              onSelectFacility={(fac: any) => setSelectedMapFac(fac)}
            />
          </Suspense>
        </div>
      )}

      {loading ? (
        <SkeletonList count={4} />
      ) : (
        <div style={{ display: 'grid', gap: '12px' }}>
          {outsideRadius && facilities.length > 0 && (
            <div className="card-surface" style={{ padding: '10px 14px', background: '#fffbeb', borderColor: '#fde68a', fontSize: '13px', fontWeight: 600, color: '#92400e' }}>
              No verified pharmacies within 25 km of {location.label}. Showing all verified pharmacies sorted nearest-first.
            </div>
          )}
          {facilities.length === 0 && (
            <div className="card-surface" style={{ padding: '18px', textAlign: 'center', color: '#475569', display: 'grid', gap: '10px' }}>
              <span>No verified pharmacies found for this filter.</span>
              {typeFilter && (
                <div>
                  <button type="button" onClick={() => setTypeFilter('')} className="btn-secondary">
                    Show all pharmacy types
                  </button>
                </div>
              )}
            </div>
          )}
          {facilities.map((fac) => (
            <article key={fac.id} className="card-surface" style={{ padding: '16px', display: 'grid', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <h2 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{fac.name}</h2>
                  <p style={{ fontSize: '13px', color: '#475569', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                    <MapPin size={13} aria-hidden="true" />
                    <span>{fac.address} · <strong>{fac.distance_km} km</strong></span>
                  </p>
                </div>
                <span className="pill pill-teal">
                  <ShieldCheck size={12} aria-hidden="true" /> Verified
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
                {fac.phone && (
                  <a href={`tel:${fac.phone}`} className="btn-secondary">
                    <PhoneCall size={14} aria-hidden="true" /> {fac.phone}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setRouteTargetId(prev => (prev === fac.id ? null : fac.id))}
                  className="btn-secondary"
                >
                  <Navigation size={14} aria-hidden="true" />
                  <span>{routeTargetId === fac.id ? 'Hide map' : 'Show location & route'}</span>
                </button>
              </div>

              {routeTargetId === fac.id && (
                <div
                  data-testid={`pharmacy-route-map-${fac.id}`}
                  style={{ marginTop: '6px', padding: '10px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #cbd5e1', display: 'grid', gap: '8px' }}
                >
                  <Suspense fallback={<div style={{ padding: '24px', textAlign: 'center', color: '#475569' }}>Loading map...</div>}>
                    <MapComponent
                      showRoute
                      userLocation={{ latitude: location.lat, longitude: location.lng }}
                      facilities={[fac]}
                      selectedFacility={fac}
                      height="240px"
                    />
                  </Suspense>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: '#475569' }}>
                    <span>Blue dot: {location.label} · Green pin: {fac.name} ({fac.distance_km} km)</span>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${fac.latitude},${fac.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: '#0f766e', fontWeight: 700, textDecoration: 'underline' }}
                    >
                      Open turn-by-turn in Google Maps &#8599;
                    </a>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

