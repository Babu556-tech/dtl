import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, PhoneCall, MapPin, ShieldCheck, AlertCircle, RefreshCw,
  Map as MapIcon, Navigation, Flag, Scale, Info, ArrowRight
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { getTranslatedErrorMessage } from '../../lib/errorMessages';
import { useLocalReservations } from '../../hooks/useLocalReservations';
import { StockStatusPill, FreshnessPill } from '../../components/StatusPill';
import { SkeletonList } from '../../components/SkeletonCard';
import CompareSheet from './CompareSheet';
import ReserveDrawer from './ReserveDrawer';
import ReportModal from './ReportModal';
import type { LocationState } from '../../hooks/useLocationPreference';
import type { FacilityAvailabilityRow, MedicineInfo } from '../../types/domain';

const MapComponent = lazy(() => import('./MapComponent'));

interface MedicineDetailPageProps {
  t: Record<string, string>;
  location: LocationState;
}

const FACILITY_TYPE_LABELS: Record<string, string> = {
  jan_aushadhi: 'Jan Aushadhi',
  phc: 'PHC Dispensary',
  govt_hospital: 'Govt Hospital',
  private_pharmacy: 'Private Pharmacy',
  chc: 'CHC Pharmacy'
};

export default function MedicineDetailPage({ t, location }: MedicineDetailPageProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { save: saveLocalReservation } = useLocalReservations();

  const [sort, setSort] = useState<'freshest' | 'nearest' | 'cheapest'>('freshest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [medicine, setMedicine] = useState<MedicineInfo | null>(null);
  const [availability, setAvailability] = useState<FacilityAvailabilityRow[]>([]);
  const [alternatives, setAlternatives] = useState<any[]>([]);
  const [pharmacistNote, setPharmacistNote] = useState('');

  const [showMap, setShowMap] = useState(false);
  const [selectedMapFacility, setSelectedMapFacility] = useState<any>(null);
  const [routeFacilityId, setRouteFacilityId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [reserveTarget, setReserveTarget] = useState<FacilityAvailabilityRow | null>(null);
  const [reportTarget, setReportTarget] = useState<FacilityAvailabilityRow | null>(null);

  const loadMedicine = () => {
    if (!id) return;
    setLoading(true);
    setError('');
    apiClient.getMedicineById(id, { sort, lat: location.lat, lng: location.lng })
      .then((res) => {
        setMedicine(res.medicine);
        setAvailability(res.availability || []);
        setAlternatives(res.alternatives || []);
        setPharmacistNote(res.pharmacist_note || t.pharmacist_subst_note);
      })
      .catch((err) => {
        setError(getTranslatedErrorMessage(err, t));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMedicine();
  }, [id, sort, location.lat, location.lng]);

  const toggleCompare = (facId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(facId)) return prev.filter(x => x !== facId);
      if (prev.length >= 3) return prev;
      return [...prev, facId];
    });
  };

  const compareRows = availability.filter(a => compareIds.includes(a.facility_id));

  if (loading && !medicine) {
    return (
      <div style={{ display: 'grid', gap: '14px' }}>
        <Link to="/" className="btn-secondary" style={{ width: 'fit-content' }}>
          <ArrowLeft size={15} /> {t.back_to_search || 'Back to Search'}
        </Link>
        <SkeletonList count={4} />
      </div>
    );
  }

  if (error && !medicine) {
    return (
      <div className="card-surface" style={{ padding: '24px', textAlign: 'center', display: 'grid', gap: '12px' }}>
        <AlertCircle size={32} color="#b91c1c" style={{ margin: '0 auto' }} />
        <h1 style={{ fontSize: '18px', fontWeight: 800 }}>Could not load medicine details</h1>
        <p style={{ fontSize: '14px', color: '#475569' }}>{error}</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
          <button type="button" onClick={loadMedicine} className="btn-primary">
            <RefreshCw size={15} /> Retry
          </button>
          <Link to="/" className="btn-secondary">Back to Search</Link>
        </div>
      </div>
    );
  }

  if (!medicine) return null;

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <div>
        <button type="button" onClick={() => navigate(-1)} className="btn-secondary" style={{ minHeight: '40px' }}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      {/* Section 1: Verified Clinical Medicine Identity (Clearly Separated from Store Stock) */}
      <section className="card-surface" aria-label="Medicine Clinical Details" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>{medicine.brand_name}</h1>
              <span className={`pill ${medicine.is_generic ? 'pill-teal' : 'pill-slate'}`}>
                {medicine.is_generic ? 'Jan Aushadhi / Generic' : 'Branded'}
              </span>
              <span className={`pill ${medicine.requires_prescription ? 'pill-amber' : 'pill-green'}`}>
                {medicine.requires_prescription ? 'Prescription Required' : 'OTC'}
              </span>
            </div>
            <p style={{ fontSize: '15px', fontWeight: 600, color: '#0f766e', marginTop: '4px' }}>
              {medicine.composition} · {medicine.strength} · {medicine.form}
            </p>
          </div>

          {medicine.price !== null && (
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>&#8377;{medicine.price}</div>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                {medicine.pack_size} {medicine.price_per_unit !== null ? `(\u20B9${medicine.price_per_unit}/unit)` : ''}
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '8px', paddingTop: '10px', borderTop: '1px solid #f1f5f9', fontSize: '13px', color: '#334155' }}>
          <div><strong>Generic salt:</strong> {medicine.generic_name}</div>
          <div><strong>Manufacturer:</strong> {medicine.manufacturer || 'Unknown'}{!medicine.manufacturer_verified ? ' (Unverified)' : ''}</div>
          <div><strong>Dosage form:</strong> {medicine.form}</div>
          <div><strong>Price note:</strong> {medicine.price_basis || 'Illustrative MRP'}</div>
        </div>
      </section>

      {/* Section 2: Pharmacy Availability List + Sort + Optional Secondary Map */}
      <section aria-label="Pharmacy availability" style={{ display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
              Pharmacy Availability ({availability.length})
            </h2>
            <p style={{ fontSize: '12px', color: '#475569' }}>
              Stock is reported by pharmacy staff — check verification time before travelling.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            {(['freshest', 'nearest', 'cheapest'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSort(mode)}
                className={sort === mode ? 'btn-primary' : 'btn-secondary'}
                style={{ minHeight: '38px', padding: '6px 12px', fontSize: '13px', textTransform: 'capitalize' }}
              >
                {t[`sort_${mode}`] || mode}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowMap(v => !v)}
              className="btn-secondary"
              style={{ minHeight: '38px', padding: '6px 12px', fontSize: '13px' }}
            >
              <MapIcon size={15} aria-hidden="true" />
              <span>{showMap ? 'Hide map' : 'Map'}</span>
            </button>
          </div>
        </div>

        {showMap && (
          <div className="card-surface" style={{ padding: '12px', display: 'grid', gap: '8px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', fontWeight: 600, color: '#334155' }}>
              <span>Map legend:</span>
              <span style={{ color: '#065f46' }}>● Fresh &amp; reservable</span>
              <span style={{ color: '#92400e' }}>● Check by phone</span>
              <span style={{ color: '#475569' }}>● Out of stock / no data</span>
            </div>
            <Suspense fallback={<div style={{ padding: '32px', textAlign: 'center', color: '#475569' }}>Loading map...</div>}>
              <MapComponent
                userLocation={{ latitude: location.lat, longitude: location.lng }}
                facilities={availability.map(a => ({
                  ...a.facility,
                  availability_state: a.availability_state,
                  status: a.inventory_status
                }))}
                selectedFacility={selectedMapFacility}
                showRoute={Boolean(selectedMapFacility)}
                onSelectFacility={(fac: any) => setSelectedMapFacility(fac)}
              />
            </Suspense>
          </div>
        )}

        {compareIds.length > 0 && (
          <div
            className="card-surface"
            style={{
              padding: '10px 14px',
              background: '#f0fdfa',
              borderColor: '#99f6e4',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px'
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f766e' }}>
              Selected {compareIds.length}/3 pharmacies to compare
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={() => setShowCompare(true)} className="btn-primary" style={{ minHeight: '36px', padding: '6px 12px' }}>
                <Scale size={14} aria-hidden="true" /> {t.compare_selected || 'Compare Pharmacies'}
              </button>
              <button type="button" onClick={() => setCompareIds([])} className="btn-secondary" style={{ minHeight: '36px', padding: '6px 12px' }}>
                Clear
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gap: '12px' }}>
          {availability.map((row) => {
            const checked = compareIds.includes(row.facility_id);
            return (
              <article
                key={row.facility_id}
                data-testid="pharmacy-availability-card"
                data-facility-id={row.facility_id}
                className="card-surface"
                style={{ padding: '16px', display: 'grid', gap: '12px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{row.facility.name}</h3>
                      <span className="pill pill-slate">{FACILITY_TYPE_LABELS[row.facility.type] || row.facility.type}</span>
                    </div>
                    <p style={{ fontSize: '13px', color: '#475569', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                      <MapPin size={13} aria-hidden="true" />
                      <span>{row.facility.locality || row.facility.address}</span>
                      {row.distance_km !== null && <span>· <strong>{row.distance_km} km</strong></span>}
                    </p>
                  </div>

                  {row.unit_price !== null && (
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>&#8377;{row.unit_price}</div>
                      <div style={{ fontSize: '12px', color: '#475569' }}>
                        {medicine.pack_size}{row.price_per_unit !== null ? ` (\u20B9${row.price_per_unit}/unit)` : ''}
                      </div>
                    </div>
                  )}
                </div>

                {/* Separate Stock Status Pill + Separate Freshness Pill */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <StockStatusPill status={row.stock_status} />
                  <FreshnessPill freshness={row.freshness} lastVerifiedAt={row.last_verified_at} />
                  {row.quantity !== null && (
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                      {row.available_quantity} available
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', color: '#475569' }}>
                  <span><strong>Hours:</strong> {row.today_hours} ({row.is_open ? 'Open now' : 'Closed'})</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <ShieldCheck size={13} color="#0f766e" aria-hidden="true" />
                    {row.facility.reliability.label}
                  </span>
                </div>

                {/* Qualifier for non-reservable rows */}
                {!row.can_reserve && (
                  <p style={{ fontSize: '12px', color: '#92400e', background: '#fffbeb', padding: '8px 10px', borderRadius: '8px', fontWeight: 600 }}>
                    {row.availability_reason === 'CLOSING_SOON'
                      ? 'Closes within 60 minutes — call pharmacy before travelling.'
                      : row.availability_reason === 'PHARMACY_CLOSED'
                        ? 'Pharmacy is currently closed for reservations.'
                        : row.availability_reason === 'NO_INVENTORY_RECORD'
                          ? 'This pharmacy has not reported stock for this medicine.'
                          : row.availability_reason === 'OUT_OF_STOCK'
                            ? 'Reported out of stock.'
                            : 'Not verified within 24 hours — please call the pharmacy to confirm stock before visiting.'}
                  </p>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {row.facility.phone && (
                      <a href={`tel:${row.facility.phone}`} className="btn-secondary" style={{ minHeight: '40px', padding: '6px 12px', fontSize: '13px' }}>
                        <PhoneCall size={14} aria-hidden="true" /> Call
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setRouteFacilityId(prev => (prev === row.facility_id ? null : row.facility_id))}
                      className="btn-secondary"
                      style={{ minHeight: '40px', padding: '6px 12px', fontSize: '13px' }}
                    >
                      <Navigation size={14} aria-hidden="true" />
                      <span>{routeFacilityId === row.facility_id ? 'Hide map' : 'Directions'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(row.facility_id)}
                      className="btn-secondary"
                      style={{
                        minHeight: '40px',
                        padding: '6px 12px',
                        fontSize: '13px',
                        borderColor: checked ? '#0f766e' : undefined,
                        background: checked ? '#f0fdfa' : undefined,
                        color: checked ? '#0f766e' : undefined
                      }}
                    >
                      {checked ? 'Selected' : 'Compare'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTarget(row)}
                      aria-label={`Report stock issue at ${row.facility.name}`}
                      className="btn-secondary"
                      style={{ minHeight: '40px', padding: '6px 10px', fontSize: '12px' }}
                    >
                      <Flag size={13} aria-hidden="true" /> Report
                    </button>
                  </div>

                  {row.can_reserve && (
                    <button
                      type="button"
                      onClick={() => setReserveTarget(row)}
                      className="btn-primary"
                      data-testid={`reserve-btn-${row.facility_id}`}
                    >
                      {t.reserve_btn || 'Reserve medicine'}
                    </button>
                  )}
                </div>

                {routeFacilityId === row.facility_id && (
                  <div
                    data-testid={`medicine-route-map-${row.facility_id}`}
                    style={{ padding: '10px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #cbd5e1', display: 'grid', gap: '8px' }}
                  >
                    <Suspense fallback={<div style={{ padding: '24px', textAlign: 'center', color: '#475569' }}>Loading map...</div>}>
                      <MapComponent
                        showRoute
                        userLocation={{ latitude: location.lat, longitude: location.lng }}
                        facilities={[{ ...row.facility, status: row.inventory_status }]}
                        selectedFacility={row.facility}
                        height="240px"
                      />
                    </Suspense>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: '#475569' }}>
                      <span>
                        Blue dot: {location.label} · Green pin: {row.facility.name}
                        {row.distance_km !== null ? ` (${row.distance_km} km)` : ''}
                      </span>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${row.facility.latitude},${row.facility.longitude}`}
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
            );
          })}
        </div>
      </section>

      {/* Section 3: Exact Composition Generic Substitutes */}
      <section aria-label="Generic alternatives" className="card-surface" style={{ padding: '18px', display: 'grid', gap: '12px' }}>
        <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
          Generic &amp; Equivalent Options ({alternatives.length})
        </h2>
        <div
          data-testid="pharmacist-substitution-note"
          style={{
            padding: '10px 12px',
            borderRadius: '10px',
            background: '#f0fdfa',
            border: '1px solid #99f6e4',
            color: '#0f766e',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            gap: '8px',
            alignItems: 'flex-start'
          }}
        >
          <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>{pharmacistNote || 'Same composition, strength and form. Confirm any substitution with your pharmacist or prescriber.'}</span>
        </div>

        {alternatives.length === 0 ? (
          <p style={{ fontSize: '13px', color: '#475569' }}>
            No exact composition, strength, and dosage-form alternatives listed in this catalog.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {alternatives.map((alt) => (
              <Link
                key={alt.id}
                to={`/medicine/${encodeURIComponent(alt.id)}`}
                className="card-surface"
                style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', background: '#f8fafc' }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '14px', color: '#0f172a' }}>{alt.brand_name}</strong>
                    {alt.is_generic && <span className="pill pill-teal">Generic</span>}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                    {alt.composition} · {alt.strength} · {alt.form} · {alt.pack_size}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ textAlign: 'right', fontSize: '13px' }}>
                    {alt.price !== null && (
                      <div style={{ fontWeight: 800, color: '#0f172a' }}>
                        &#8377;{alt.price} / {alt.pack_size}
                      </div>
                    )}
                    <div style={{ fontSize: '11px', color: '#0f766e', fontWeight: 700 }}>
                      {alt.verified_pharmacy_count} pharmacies
                    </div>
                  </div>
                  <ArrowRight size={16} color="#0f766e" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {showCompare && compareRows.length > 0 && (
        <CompareSheet
          medicine={medicine}
          rows={compareRows}
          onClose={() => setShowCompare(false)}
          onReserve={(r) => setReserveTarget(r)}
        />
      )}

      {reserveTarget && (
        <ReserveDrawer
          medicine={medicine}
          row={reserveTarget}
          t={t}
          onClose={() => setReserveTarget(null)}
          onSuccess={(reservation, secret) => {
            saveLocalReservation({
              id: reservation.id,
              secret,
              code: reservation.code,
              medicineId: reservation.medicine_id,
              medicineName: reservation.brand_name || medicine.brand_name,
              facilityName: reservation.facility_name || reserveTarget.facility.name,
              quantity: reservation.quantity,
              expiresAt: reservation.hold_expires_at,
              savedAt: new Date().toISOString()
            });
            setReserveTarget(null);
            navigate(`/r/${encodeURIComponent(reservation.id)}#${secret}`);
          }}
        />
      )}

      {reportTarget && (
        <ReportModal
          facility={{ id: reportTarget.facility_id, name: reportTarget.facility.name }}
          medicine={{ id: medicine.id, brand_name: medicine.brand_name }}
          onClose={() => setReportTarget(null)}
          onSuccess={() => {
            setReportTarget(null);
            loadMedicine();
          }}
        />
      )}
    </div>
  );
}

