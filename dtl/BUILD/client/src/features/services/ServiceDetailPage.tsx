import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Volume2, Square, PhoneCall, Navigation, Scale,
  CalendarPlus, CheckCircle2, AlertCircle, Clock, ShieldCheck, ExternalLink, Info, X
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { SkeletonList } from '../../components/SkeletonCard';
import { useSpeechSynthesis } from '../../hooks/useSpeechSynthesis';
import type { LocationState } from '../../hooks/useLocationPreference';
import type { LanguageCode } from '../../types/domain';

const MapComponent = lazy(() => import('../patient/MapComponent'));

const APPT_STORAGE_KEY = 'swasthya_diag_appointments';

interface ServiceDetailPageProps {
  t: Record<string, string>;
  lang: LanguageCode;
  location: LocationState;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  AVAILABLE: { label: 'Available', cls: 'pill pill-green' },
  LIMITED_AVAILABILITY: { label: 'Limited slots', cls: 'pill pill-amber' },
  APPOINTMENT_REQUIRED: { label: 'Appointment required', cls: 'pill pill-teal' },
  TEMPORARILY_UNAVAILABLE: { label: 'Temporarily unavailable', cls: 'pill pill-red' },
  NOT_OFFERED: { label: 'Not offered', cls: 'pill pill-slate' },
  UNVERIFIED: { label: 'Unverified', cls: 'pill pill-slate' },
  STALE: { label: 'Stale (>48h) — Call facility', cls: 'pill pill-amber' }
};

export default function ServiceDetailPage({ t, lang, location }: ServiceDetailPageProps) {
  const { id } = useParams();
  const { supported: ttsSupported, speaking, audioError, speak, stop } = useSpeechSynthesis();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [service, setService] = useState<any>(null);
  const [facilities, setFacilities] = useState<any[]>([]);
  const [disclaimer, setDisclaimer] = useState('');

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [routeFacId, setRouteFacId] = useState<string | null>(null);

  // Appointment request state
  const [apptTarget, setApptTarget] = useState<any>(null);
  const [patientName, setPatientName] = useState('');
  const [patientContact, setPatientContact] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [preferredTime, setPreferredTime] = useState('Morning (9 AM - 12 PM)');
  const [apptMessage, setApptMessage] = useState('');
  const [submittingAppt, setSubmittingAppt] = useState(false);
  const [apptError, setApptError] = useState('');
  const [submittedAppt, setSubmittedAppt] = useState<any>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiClient
      .getDiagnosticServiceDetail(id, location.lat, location.lng)
      .then((res) => {
        if (cancelled) return;
        setService(res.service);
        setFacilities(res.facilities || []);
        setDisclaimer(res.disclaimer || '');
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Unable to load diagnostic service.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, location.lat, location.lng]);

  const toggleCompare = (facId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(facId)) return prev.filter((x) => x !== facId);
      if (prev.length >= 3) return [...prev.slice(1), facId];
      return [...prev, facId];
    });
  };

  const handleToggleAudio = () => {
    if (!service) return;
    if (speaking) {
      stop();
      return;
    }
    const text = `${service.name}. ${service.shortDescription} ${service.fullDescription} Preparation: ${service.preparation} Fasting: ${service.fastingRequirement}`;
    speak(text, lang);
  };

  const handleSubmitAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptTarget || !service) return;
    setSubmittingAppt(true);
    setApptError('');
    try {
      const idemKey = `dapp-${service.id}-${apptTarget.facilityId}-${Date.now()}`;
      const res = await apiClient.createDiagnosticAppointment(
        {
          patientName,
          patientContact,
          serviceId: service.id,
          facilityId: apptTarget.facilityId,
          preferredDate,
          preferredTime,
          message: apptMessage
        },
        idemKey
      );
      const record = {
        ...res.appointment,
        secret: res.accessSecret || ''
      };
      setSubmittedAppt(record);
      setApptTarget(null);
      try {
        const prev = JSON.parse(localStorage.getItem(APPT_STORAGE_KEY) || '[]');
        localStorage.setItem(APPT_STORAGE_KEY, JSON.stringify([record, ...prev].slice(0, 15)));
      } catch {}
    } catch (err: any) {
      setApptError(err?.message || 'Unable to submit appointment request.');
    } finally {
      setSubmittingAppt(false);
    }
  };

  const handleCancelAppointment = async () => {
    if (!submittedAppt?.id || !submittedAppt?.secret) return;
    try {
      const res = await apiClient.cancelDiagnosticAppointment(submittedAppt.id, submittedAppt.secret);
      setSubmittedAppt((prev: any) => ({ ...prev, status: res.appointment?.status || 'CANCELLED' }));
    } catch (err: any) {
      setApptError(err?.message || 'Unable to cancel request.');
    }
  };

  if (loading) return <SkeletonList count={4} />;

  if (error || !service) {
    return (
      <div className="card-surface" style={{ padding: '20px', display: 'grid', gap: '12px' }}>
        <p role="alert" style={{ color: '#991b1b', fontWeight: 700 }}>{error || 'Diagnostic service not found.'}</p>
        <div>
          <Link to="/services" className="btn-secondary">
            <ArrowLeft size={15} aria-hidden="true" /> Back to Services
          </Link>
        </div>
      </div>
    );
  }

  const comparedFacilities = facilities.filter((f) => compareIds.includes(f.facilityId));

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <Link to="/services" className="btn-secondary" style={{ minHeight: '38px', padding: '6px 12px', fontSize: '13px' }}>
          <ArrowLeft size={15} aria-hidden="true" /> All Diagnostic Services
        </Link>

        {ttsSupported && (
          <button
            type="button"
            data-testid="service-audio-toggle"
            onClick={handleToggleAudio}
            className="btn-secondary"
            style={{ minHeight: '38px', padding: '6px 12px', fontSize: '13px' }}
          >
            {speaking ? <Square size={14} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            <span>{speaking ? (t.services_stop_audio || 'Stop audio') : (t.services_listen || 'Listen')}</span>
          </button>
        )}
      </div>

      {audioError && (
        <p role="status" style={{ fontSize: '12px', color: '#92400e', fontWeight: 600 }}>
          {audioError}
        </p>
      )}

      {/* General Patient Education (clearly separated from facility availability) */}
      <section className="card-surface" style={{ padding: '20px', display: 'grid', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="pill pill-teal">{service.category}</span>
            <span className="pill pill-slate">General Patient Information</span>
          </div>
          <h1 style={{ fontSize: 'clamp(22px, 4vw, 28px)', fontWeight: 800, color: '#0f172a', marginTop: '8px' }}>
            {service.name}
          </h1>
          <p style={{ fontSize: '15px', color: '#334155', lineHeight: 1.55, marginTop: '6px' }}>
            {service.fullDescription}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
          <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h2 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>What does it measure?</h2>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#334155', display: 'grid', gap: '4px' }}>
              {(service.whatItMeasures || []).map((item: string, i: number) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h2 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>Why is this test performed?</h2>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#334155', display: 'grid', gap: '4px' }}>
              {(service.commonUses || []).map((item: string, i: number) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '10px', fontSize: '13px', color: '#334155' }}>
          <div style={{ padding: '12px', borderRadius: '10px', background: '#f0fdfa', border: '1px solid #ccfbf1' }}>
            <strong style={{ color: '#0f766e', display: 'block', marginBottom: '3px' }}>Sample or Procedure</strong>
            <span>{service.sampleOrProcedure} {service.howItWorks}</span>
          </div>

          <div style={{ padding: '12px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a' }}>
            <strong style={{ color: '#92400e', display: 'block', marginBottom: '3px' }}>Preparation &amp; Fasting Requirements</strong>
            <span>{service.preparation}</span>
            {service.fastingRequirement && (
              <div style={{ marginTop: '6px', fontWeight: 700, color: '#78350f' }}>
                Fasting: {service.fastingRequirement}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <strong style={{ color: '#0f172a', display: 'block', marginBottom: '3px' }}>Duration &amp; Reporting</strong>
              <span>{service.procedureDuration || 'Depends on facility.'} {service.reportingTimeInformation || ''}</span>
            </div>
            <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <strong style={{ color: '#0f172a', display: 'block', marginBottom: '3px' }}>Appointments</strong>
              <span>{service.appointmentInformation}</span>
            </div>
          </div>

          {service.importantNotes?.length > 0 && (
            <details style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }} open>
              <summary style={{ fontWeight: 800, color: '#0f172a', cursor: 'pointer' }}>
                Important things to confirm before visiting
              </summary>
              <ul style={{ margin: '8px 0 0', paddingLeft: '18px', display: 'grid', gap: '4px' }}>
                {service.importantNotes.map((note: string, idx: number) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </details>
          )}

          {service.educationalSources?.length > 0 && (
            <div style={{ fontSize: '12px', color: '#475569' }}>
              <strong>Sources:</strong>{' '}
              {service.educationalSources.map((src: any, idx: number) => (
                <span key={idx}>
                  {idx > 0 && ' · '}
                  <a href={src.url} target="_blank" rel="noreferrer" style={{ color: '#0f766e', textDecoration: 'underline' }}>
                    {src.organization} <ExternalLink size={11} style={{ display: 'inline' }} />
                  </a>
                </span>
              ))}
            </div>
          )}
        </div>

        <div role="note" style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', padding: '10px 12px', borderRadius: '10px', background: '#f1f5f9', fontSize: '12px', color: '#334155', fontWeight: 600 }}>
          <Info size={16} color="#475569" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>{t.services_disclaimer || disclaimer}</span>
        </div>
      </section>

      {/* Active Submitted Appointment Confirmation */}
      {submittedAppt && (
        <section
          data-testid="diagnostic-appointment-confirmation"
          className="card-surface"
          style={{ padding: '18px', background: '#ecfdf5', borderColor: '#6ee7b7', display: 'grid', gap: '10px' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#065f46', fontWeight: 800, fontSize: '16px' }}>
              <CheckCircle2 size={20} aria-hidden="true" />
              <span>Request Submitted — Ref: {submittedAppt.referenceNumber}</span>
            </div>
            <span className="pill pill-amber">{submittedAppt.status}</span>
          </div>
          <p style={{ fontSize: '13px', color: '#064e3b' }}>
            <strong>Note:</strong> This is a request only, not a confirmed appointment. {submittedAppt.facilityName} must confirm your slot
            ({submittedAppt.preferredDate}{submittedAppt.preferredTime ? `, ${submittedAppt.preferredTime}` : ''}).
          </p>
          {submittedAppt.status !== 'CANCELLED' && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={handleCancelAppointment} className="btn-secondary" style={{ minHeight: '38px', fontSize: '13px' }}>
                Cancel request
              </button>
              {submittedAppt.facilityPhone && (
                <a href={`tel:${submittedAppt.facilityPhone}`} className="btn-secondary" style={{ minHeight: '38px', fontSize: '13px' }}>
                  <PhoneCall size={14} aria-hidden="true" /> Call {submittedAppt.facilityPhone}
                </a>
              )}
            </div>
          )}
        </section>
      )}

      {/* Facility-Specific Availability & Comparison */}
      <section aria-label="Facility availability" style={{ display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            Facility Availability ({facilities.length})
          </h2>
          {compareIds.length > 0 && (
            <button type="button" onClick={() => setShowCompare((v) => !v)} className="btn-primary" style={{ minHeight: '38px', fontSize: '13px' }}>
              <Scale size={14} aria-hidden="true" /> {t.services_compare_btn || 'Compare Facilities'} ({compareIds.length}/3)
            </button>
          )}
        </div>

        {showCompare && comparedFacilities.length > 0 && (
          <div data-testid="service-compare-panel" className="card-surface" style={{ padding: '14px', overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <strong style={{ fontSize: '14px' }}>Facility Comparison (up to 3)</strong>
              <button type="button" onClick={() => setShowCompare(false)} className="btn-secondary" style={{ minHeight: '32px', padding: '4px 8px', fontSize: '12px' }}>
                <X size={13} /> Close
              </button>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>Facility</th>
                  <th style={{ padding: '8px' }}>Availability</th>
                  <th style={{ padding: '8px' }}>Verified Price</th>
                  <th style={{ padding: '8px' }}>Turnaround</th>
                  <th style={{ padding: '8px' }}>Home Collection</th>
                  <th style={{ padding: '8px' }}>Verified</th>
                </tr>
              </thead>
              <tbody>
                {comparedFacilities.map((row) => (
                  <tr key={row.facilityId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px', fontWeight: 700 }}>{row.facility?.name}<br /><span style={{ fontWeight: 400, color: '#475569' }}>{row.distanceKm !== null ? `${row.distanceKm} km` : ''}</span></td>
                    <td style={{ padding: '8px' }}>{STATUS_BADGE[row.availabilityStatus]?.label || row.availabilityStatus}</td>
                    <td style={{ padding: '8px', fontWeight: 700 }}>{row.priceDisplay}</td>
                    <td style={{ padding: '8px' }}>{row.turnaroundTime || 'Ask facility'}</td>
                    <td style={{ padding: '8px' }}>{row.homeCollectionAvailable ? 'Yes' : 'No'}</td>
                    <td style={{ padding: '8px' }}>{row.freshnessLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {facilities.length === 0 ? (
          <div className="card-surface" style={{ padding: '18px', color: '#475569', fontSize: '14px' }}>
            No verified facilities have listed availability for {service.name} yet.
          </div>
        ) : (
          facilities.map((row) => {
            const badge = STATUS_BADGE[row.availabilityStatus] || STATUS_BADGE.UNVERIFIED;
            const checked = compareIds.includes(row.facilityId);
            return (
              <article key={row.facilityId} data-testid="service-facility-card" className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{row.facility?.name}</h3>
                    <p style={{ fontSize: '13px', color: '#475569' }}>
                      {row.facility?.address}{row.distanceKm !== null ? ` · ${row.distanceKm} km` : ''}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: row.price !== null ? '#0f172a' : '#475569' }}>
                      {row.price !== null ? row.priceDisplay : (t.services_price_not_provided || 'Price not provided by facility.')}
                    </div>
                    {row.turnaroundTime && <div style={{ fontSize: '12px', color: '#475569' }}>Report: {row.turnaroundTime}</div>}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span className={badge.cls}>{badge.label}</span>
                  <span className="pill pill-slate">
                    <Clock size={12} aria-hidden="true" /> {row.freshnessLabel}
                  </span>
                  {row.homeCollectionAvailable && (
                    <span className="pill pill-teal">
                      <ShieldCheck size={12} aria-hidden="true" /> Home collection
                    </span>
                  )}
                </div>

                {row.notes && <p style={{ fontSize: '12px', color: '#475569' }}>{row.notes}</p>}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {row.facility?.phone && (
                      <a href={`tel:${row.facility.phone}`} className="btn-secondary" style={{ minHeight: '38px', fontSize: '13px', padding: '6px 12px' }}>
                        <PhoneCall size={14} aria-hidden="true" /> Call
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setRouteFacId((prev) => (prev === row.facilityId ? null : row.facilityId))}
                      className="btn-secondary"
                      style={{ minHeight: '38px', fontSize: '13px', padding: '6px 12px' }}
                    >
                      <Navigation size={14} aria-hidden="true" /> {routeFacId === row.facilityId ? 'Hide map' : 'Directions'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(row.facilityId)}
                      className="btn-secondary"
                      style={{
                        minHeight: '38px',
                        fontSize: '13px',
                        padding: '6px 12px',
                        background: checked ? '#f0fdfa' : undefined,
                        borderColor: checked ? '#0f766e' : undefined
                      }}
                    >
                      <Scale size={14} aria-hidden="true" /> {checked ? 'Selected' : 'Compare'}
                    </button>
                  </div>

                  {row.canRequestAppointment ? (
                    <button
                      type="button"
                      data-testid={`request-appt-${row.facilityId}`}
                      onClick={() => { setApptTarget(row); setApptError(''); }}
                      className="btn-primary"
                      style={{ minHeight: '38px', fontSize: '13px', padding: '6px 14px' }}
                    >
                      <CalendarPlus size={14} aria-hidden="true" /> {t.services_request_appt || 'Request Appointment'}
                    </button>
                  ) : (
                    <span style={{ fontSize: '12px', color: '#92400e', fontWeight: 600, alignSelf: 'center' }}>
                      Call facility directly to confirm
                    </span>
                  )}
                </div>

                {routeFacId === row.facilityId && row.facility?.latitude && row.facility?.longitude && (
                  <div style={{ padding: '10px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #cbd5e1', display: 'grid', gap: '8px' }}>
                    <Suspense fallback={<div style={{ padding: '24px', textAlign: 'center', color: '#475569' }}>Loading map...</div>}>
                      <MapComponent
                        showRoute
                        userLocation={{ latitude: location.lat, longitude: location.lng }}
                        facilities={[row.facility]}
                        selectedFacility={row.facility}
                        height="240px"
                      />
                    </Suspense>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Appointment Request Modal / Inline Form */}
      {apptTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Request diagnostic appointment"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <form
            onSubmit={handleSubmitAppointment}
            className="card-surface"
            style={{ width: '100%', maxWidth: '460px', padding: '20px', display: 'grid', gap: '12px', background: '#ffffff' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>Request Appointment</h2>
              <button type="button" onClick={() => setApptTarget(null)} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}>
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: '13px', color: '#475569' }}>
              <strong>{service.name}</strong> at <strong>{apptTarget.facility?.name}</strong>. This submits a request only; facility staff must confirm your time slot.
            </p>

            {apptError && (
              <p role="alert" style={{ fontSize: '12px', color: '#991b1b', fontWeight: 700, display: 'flex', gap: '6px', alignItems: 'center' }}>
                <AlertCircle size={14} /> {apptError}
              </p>
            )}

            <input type="text" required placeholder="Patient name" value={patientName} onChange={(e) => setPatientName(e.target.value)} style={{ minHeight: '42px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
            <input type="text" required placeholder="Phone number" value={patientContact} onChange={(e) => setPatientContact(e.target.value)} style={{ minHeight: '42px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input type="date" required value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} style={{ minHeight: '42px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
              <input type="text" placeholder="Preferred time" value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)} style={{ minHeight: '42px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />
            </div>
            <textarea rows={2} placeholder="Optional note (e.g., fasting inquiry)" value={apptMessage} onChange={(e) => setApptMessage(e.target.value)} style={{ padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px' }} />

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setApptTarget(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={submittingAppt} className="btn-primary">
                {submittingAppt ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

