import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Link, useParams, useLocation, useNavigate } from 'react-router-dom';
import {
  PhoneCall, Navigation, Copy, Share2, CalendarPlus, Bell, CheckCircle2,
  AlertTriangle, Clock, ShieldAlert, ArrowRight, XCircle, Star, Info
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { getTranslatedErrorMessage } from '../../lib/errorMessages';
import { formatCountdown, formatExactLocalTime } from '../../lib/timeFormat';
import { buildWhatsAppShareUrl, triggerIcsDownload } from '../../lib/icsDownload';
import { useLocalReservations } from '../../hooks/useLocalReservations';
import { SkeletonList } from '../../components/SkeletonCard';
import FeedbackModal from './FeedbackModal';
import type { LocationState } from '../../hooks/useLocationPreference';
import type { ReservationRecord } from '../../types/domain';

const MapComponent = lazy(() => import('./MapComponent'));

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export default function ReservationDetailPage({ t, location: userArea }: { t: Record<string, string>; location?: LocationState }) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { items: localRefs, save: saveLocal } = useLocalReservations();

  const areaLat = userArea?.lat ?? 12.9298;
  const areaLng = userArea?.lng ?? 77.5838;

  const hashSecret = (location.hash || '').replace(/^#/, '').trim();
  const querySecret = new URLSearchParams(location.search).get('secret') || '';
  const storedSecret = localRefs.find(r => r.id === id)?.secret || '';
  const secret = hashSecret || querySecret || storedSecret;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reservation, setReservation] = useState<ReservationRecord | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showRouteMap, setShowRouteMap] = useState(false);

  const [pushStatus, setPushStatus] = useState('');
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const fetchReservation = () => {
    if (!id) return;
    setLoading(true);
    setError('');
    apiClient.getReservationById(id, secret)
      .then((res) => {
        const doc = res.reservation;
        setReservation(doc);
        try {
          localStorage.setItem(`swasthya_cached_res:${id}`, JSON.stringify(doc));
        } catch {}
        if (doc?.id && secret) {
          saveLocal({
            id: doc.id,
            secret,
            code: doc.code,
            medicineId: doc.medicine_id,
            medicineName: doc.brand_name || doc.medicine_name,
            facilityName: doc.facility_name,
            quantity: doc.quantity,
            expiresAt: doc.hold_expires_at,
            savedAt: new Date().toISOString()
          });
        }
      })
      .catch((err) => {
        // Offline cache fallback for read-only display
        try {
          const cached = JSON.parse(localStorage.getItem(`swasthya_cached_res:${id}`) || 'null');
          if (cached && err?.isNetworkError) {
            setReservation(cached);
            setError('Showing cached reservation details while offline.');
            return;
          }
        } catch {}
        setError(getTranslatedErrorMessage(err, t));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchReservation();
  }, [id, secret]);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/r/${encodeURIComponent(id || '')}${secret ? `#${secret}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  const handleCancel = async () => {
    if (!reservation) return;
    setCancelling(true);
    setError('');
    try {
      await apiClient.cancelReservation(reservation.id, secret);
      fetchReservation();
    } catch (err) {
      setError(getTranslatedErrorMessage(err, t));
    } finally {
      setCancelling(false);
    }
  };

  const handleEnablePush = async () => {
    if (!reservation) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    if (isIos && !isStandalone) {
      setPushStatus('On iPhone/iPad Safari, tap Share -> Add to Home Screen first to enable Web Push alerts. Use Copy Link or Download Calendar (.ics) in the meantime.');
      return;
    }
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('Web Push is not supported in this browser. Please save your reservation link or download the .ics reminder.');
      return;
    }
    setPushBusy(true);
    setPushStatus('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setPushStatus('Notification permission was declined. Your reservation stays active — keep your bookmark link.');
        return;
      }
      const keyRes = await apiClient.getPushPublicKey();
      if (!keyRes?.supported || !keyRes.publicKey) {
        setPushStatus('Browser notifications granted locally, but server VAPID push keys are not enabled in this environment. Use your bookmark link or .ics reminder.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey)
      });
      await apiClient.subscribePush(reservation.id, secret, sub.toJSON());
      setPushStatus('Push alerts enabled for status updates on this reservation.');
    } catch (err: any) {
      setPushStatus(err?.message || 'Could not enable push alerts cleanly; save your link instead.');
    } finally {
      setPushBusy(false);
    }
  };

  if (loading && !reservation) {
    return <SkeletonList count={2} />;
  }

  if (error && !reservation) {
    return (
      <section className="card-surface" style={{ padding: '24px', textAlign: 'center', display: 'grid', gap: '12px' }}>
        <AlertTriangle size={32} color="#b91c1c" style={{ margin: '0 auto' }} />
        <h1 style={{ fontSize: '18px', fontWeight: 800 }}>Reservation unavailable</h1>
        <p style={{ fontSize: '14px', color: '#475569' }}>{error}</p>
        <p style={{ fontSize: '13px', color: '#475569' }}>
          Guest reservations require the complete private link (`/r/id#secret`) created when reserving.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/reservations" className="btn-secondary">Open Reservations</Link>
          <Link to="/" className="btn-primary">Back to Search</Link>
        </div>
      </section>
    );
  }

  if (!reservation) return null;

  const isTerminalFailed = ['rejected', 'cancelled', 'expired'].includes(reservation.status);
  const isActive = ['pending', 'confirmed'].includes(reservation.status);
  const directionsUrl = reservation.latitude && reservation.longitude
    ? `https://www.google.com/maps/dir/?api=1&destination=${reservation.latitude},${reservation.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(reservation.facility_name + ' ' + reservation.facility_address)}`;

  const shareUrl = `${window.location.origin}/r/${encodeURIComponent(reservation.id)}${secret ? `#${secret}` : ''}`;

  return (
    <div style={{ display: 'grid', gap: '16px', maxWidth: '680px', margin: '0 auto' }}>
      {error && (
        <div role="status" className="card-surface" style={{ padding: '12px', background: '#fffbeb', borderColor: '#fde68a', fontSize: '13px', fontWeight: 600, color: '#92400e' }}>
          {error}
        </div>
      )}

      {/* Status + Large Pickup Code Card */}
      <section className="card-surface" style={{ padding: '20px', textAlign: 'center', display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>
            Reservation ID: <code>{reservation.id}</code>
          </span>
          <span
            data-testid="reservation-status-badge"
            className={`pill ${
              reservation.status === 'confirmed' || reservation.status === 'collected'
                ? 'pill-green'
                : reservation.status === 'pending'
                  ? 'pill-amber'
                  : 'pill-red'
            }`}
            style={{ textTransform: 'uppercase' }}
          >
            {reservation.status}
          </span>
        </div>

        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {t.pickup_code_label || 'Your Pickup Code'}
          </div>
          <div
            data-testid="pickup-code-display"
            style={{
              fontSize: 'clamp(34px, 8vw, 44px)',
              fontWeight: 900,
              letterSpacing: '0.16em',
              color: '#0f766e',
              marginTop: '4px',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {reservation.code}
          </div>
        </div>

        {isActive && (
          <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '12px', padding: '10px 14px', fontSize: '14px', fontWeight: 700, color: '#0f766e', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <Clock size={16} aria-hidden="true" />
            <span>{formatCountdown(reservation.hold_expires_at, nowMs)} · Collect by {formatExactLocalTime(reservation.hold_expires_at)}</span>
          </div>
        )}

        {isTerminalFailed && (
          <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '14px', textAlign: 'left', display: 'grid', gap: '10px' }}>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#991b1b', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <XCircle size={17} aria-hidden="true" />
              <span>Reservation {reservation.status}</span>
            </div>
            {reservation.reject_reason && (
              <p style={{ fontSize: '13px', color: '#7f1d1d' }}>
                <strong>Reason:</strong> {reservation.reject_reason}
              </p>
            )}
            <Link
              to={`/medicine/${encodeURIComponent(reservation.medicine_id)}`}
              className="btn-primary"
              data-testid="find-another-pharmacy-btn"
            >
              <span>{t.find_another_pharmacy || 'Find this medicine at another pharmacy'}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {/* Medicine & Pharmacy Details */}
      <section className="card-surface" style={{ padding: '18px', display: 'grid', gap: '10px' }}>
        <h1 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
          {reservation.brand_name} ({reservation.quantity}x)
        </h1>
        <p style={{ fontSize: '13px', color: '#334155' }}>
          {reservation.composition} · {reservation.strength} · {reservation.form} · {reservation.pack_size}
        </p>

        {reservation.requires_prescription && (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '10px', fontSize: '13px', color: '#92400e', display: 'flex', gap: '8px' }}>
            <ShieldAlert size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>Bring your original doctor&apos;s prescription to the counter.</span>
          </div>
        )}

        <div style={{ paddingTop: '10px', borderTop: '1px solid #f1f5f9', fontSize: '13px', display: 'grid', gap: '4px', color: '#334155' }}>
          <strong style={{ fontSize: '15px', color: '#0f172a' }}>{reservation.facility_name}</strong>
          <span>{reservation.facility_address}</span>
          <span><strong>Hours:</strong> {reservation.today_hours || 'See pharmacy'}</span>
          {reservation.price !== null && (
            <span><strong>Estimated counter total:</strong> &#8377;{(reservation.price * reservation.quantity).toFixed(2).replace(/\.00$/, '')}</span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
          {reservation.facility_phone && (
            <a href={`tel:${reservation.facility_phone}`} className="btn-secondary" style={{ flex: '1 1 130px' }}>
              <PhoneCall size={15} aria-hidden="true" /> Call pharmacy
            </a>
          )}
          <button
            type="button"
            onClick={() => setShowRouteMap(v => !v)}
            className="btn-secondary"
            style={{ flex: '1 1 140px' }}
          >
            <Navigation size={15} aria-hidden="true" />
            <span>{showRouteMap ? 'Hide map' : 'Show location & route'}</span>
          </button>
        </div>

        {showRouteMap && (
          <div
            data-testid="reservation-route-map"
            style={{ marginTop: '8px', display: 'grid', gap: '8px', padding: '10px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #cbd5e1' }}
          >
            {reservation.latitude && reservation.longitude ? (
              <Suspense fallback={<div style={{ padding: '24px', textAlign: 'center', color: '#475569' }}>Loading map...</div>}>
                <MapComponent
                  showRoute
                  userLocation={{ latitude: areaLat, longitude: areaLng }}
                  facilities={[
                    {
                      id: reservation.facility_id,
                      name: reservation.facility_name,
                      address: reservation.facility_address,
                      latitude: reservation.latitude,
                      longitude: reservation.longitude,
                      status: 'in_stock'
                    }
                  ]}
                  selectedFacility={{
                    id: reservation.facility_id,
                    name: reservation.facility_name,
                    address: reservation.facility_address,
                    latitude: reservation.latitude,
                    longitude: reservation.longitude
                  }}
                  height="260px"
                />
              </Suspense>
            ) : (
              <p style={{ fontSize: '12px', color: '#475569' }}>
                Coordinates unavailable for this pharmacy; address: {reservation.facility_address}.
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: '#475569' }}>
              <span>Blue dot: your selected area · Green pin: {reservation.facility_name}</span>
              <a href={directionsUrl} target="_blank" rel="noreferrer" style={{ color: '#0f766e', fontWeight: 700, textDecoration: 'underline' }}>
                Open turn-by-turn in Google Maps &#8599;
              </a>
            </div>
          </div>
        )}
      </section>

      {/* Recovery Link, Share, Calendar (.ics), Web Push */}
      <section className="card-surface" style={{ padding: '18px', display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', color: '#334155' }}>
          <Info size={16} color="#0f766e" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>
            Save or bookmark your private reservation link so you can open or cancel this reservation on another device without an account.
          </span>
        </div>

        <a
          href={`/r/${encodeURIComponent(reservation.id)}${secret ? `#${secret}` : ''}`}
          data-testid="secret-pass-link"
          style={{ fontSize: '12px', color: '#0f766e', wordBreak: 'break-all', fontWeight: 700 }}
        >
          {shareUrl}
        </a>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button type="button" onClick={handleCopyLink} className="btn-secondary" style={{ flex: '1 1 140px' }}>
            {copied ? <CheckCircle2 size={15} color="#059669" /> : <Copy size={15} />}
            <span>{copied ? 'Link copied' : 'Copy link'}</span>
          </button>

          <a
            href={buildWhatsAppShareUrl(reservation, secret)}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary"
            style={{ flex: '1 1 140px' }}
          >
            <Share2 size={15} aria-hidden="true" /> WhatsApp share
          </a>

          <button
            type="button"
            onClick={() => triggerIcsDownload(reservation.id, secret)}
            className="btn-secondary"
            style={{ flex: '1 1 150px' }}
          >
            <CalendarPlus size={15} aria-hidden="true" /> Add to Calendar (.ics)
          </button>

          <button
            type="button"
            onClick={handleEnablePush}
            disabled={pushBusy}
            className="btn-secondary"
            style={{ flex: '1 1 160px' }}
          >
            <Bell size={15} aria-hidden="true" /> {pushBusy ? 'Enabling...' : 'Web Push alerts'}
          </button>
        </div>

        {pushStatus && (
          <p role="status" style={{ fontSize: '12px', color: '#334155', background: '#f8fafc', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            {pushStatus}
          </p>
        )}
      </section>

      {/* Alternative pharmacies preview on failure */}
      {isTerminalFailed && (reservation.alternatives?.length || 0) > 0 && (
        <section className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800 }}>Nearby pharmacies with fresh stock</h2>
          {reservation.alternatives!.map((alt: any) => (
            <button
              key={`${alt.facility_id}-${alt.medicine_id}`}
              type="button"
              onClick={() => navigate(`/medicine/${encodeURIComponent(alt.medicine_id)}`)}
              className="btn-secondary"
              style={{ justifyContent: 'space-between', textAlign: 'left' }}
            >
              <span>{alt.facility_name} · {alt.available_quantity} left · {alt.distance_km} km</span>
              <ArrowRight size={15} />
            </button>
          ))}
        </section>
      )}

      {/* Cancel / Feedback Actions */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        {isActive && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="btn-secondary"
            data-testid="cancel-reservation-btn"
            style={{ flex: 1, borderColor: '#fecaca', color: '#991b1b' }}
          >
            {cancelling ? 'Cancelling...' : 'Cancel reservation'}
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowFeedback(true)}
          className="btn-secondary"
          style={{ flex: 1 }}
        >
          <Star size={15} aria-hidden="true" /> Did you get your medicine?
        </button>
      </div>

      {showFeedback && (
        <FeedbackModal
          facility={{ id: reservation.facility_id, name: reservation.facility_name }}
          reservation={reservation}
          t={t}
          onClose={() => setShowFeedback(false)}
          onSuccess={() => setShowFeedback(false)}
        />
      )}
    </div>
  );
}

