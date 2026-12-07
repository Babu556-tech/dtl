import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck2, Trash2, ArrowRight, Link2, Info } from 'lucide-react';
import { useLocalReservations } from '../../hooks/useLocalReservations';
import { formatExactLocalTime } from '../../lib/timeFormat';

export default function ReservationsListPage({ t }: { t: Record<string, string> }) {
  const navigate = useNavigate();
  const { items, remove, clearAll } = useLocalReservations();
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');

  const handleOpenLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = linkInput.trim();
    if (!raw) {
      setLinkError('Paste your reservation link (e.g. /r/res-...#secret).');
      return;
    }
    try {
      const parsed = raw.startsWith('http') ? new URL(raw) : new URL(raw.startsWith('/') ? raw : `/${raw}`, window.location.origin);
      const match = parsed.pathname.match(/^\/(?:r|reservations)\/([^/]+)$/);
      if (!match) {
        setLinkError('Link format not recognized. Expected /r/<id>#<secret>.');
        return;
      }
      setLinkError('');
      navigate(`${parsed.pathname}${parsed.hash}`);
    } catch {
      setLinkError('Could not parse that link.');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '16px', maxWidth: '680px', margin: '0 auto' }}>
      <header>
        <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
          {t.nav_reservations || 'Reservations'}
        </h1>
        <p style={{ fontSize: '13px', color: '#475569', marginTop: '4px', display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
          <Info size={15} color="#0f766e" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>{t.reservations_local_notice || 'Saved on this browser only — not a cloud account. Save your reservation link to open it on any phone.'}</span>
        </p>
      </header>

      {/* Open Existing Reservation via Secret Link */}
      <form onSubmit={handleOpenLink} className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
        <label htmlFor="open-reservation-link" style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Link2 size={16} color="#0f766e" aria-hidden="true" /> Open an existing reservation link
        </label>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            id="open-reservation-link"
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="/r/res-...#secret"
            style={{ flex: '1 1 200px', minHeight: '44px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '10px' }}
          />
          <button type="submit" className="btn-primary">Open</button>
        </div>
        {linkError && <p role="alert" style={{ fontSize: '13px', color: '#b91c1c', fontWeight: 600 }}>{linkError}</p>}
      </form>

      {/* Saved Local List */}
      <section aria-label="Saved reservations on this device" style={{ display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800 }}>Saved on this device ({items.length})</h2>
          {items.length > 0 && (
            <button type="button" onClick={clearAll} style={{ background: 'none', border: 'none', color: '#b91c1c', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
              Clear all local entries
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="card-surface" style={{ padding: '24px', textAlign: 'center', display: 'grid', gap: '10px' }}>
            <CalendarCheck2 size={34} color="#0f766e" style={{ margin: '0 auto' }} aria-hidden="true" />
            <p style={{ fontSize: '14px', color: '#475569' }}>
              No reservations saved on this browser yet.
            </p>
            <Link to="/" className="btn-primary" style={{ margin: '0 auto' }}>
              Find medicines
            </Link>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="card-surface" style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '15px', color: '#0f172a' }}>{item.medicineName} ({item.quantity}x)</strong>
                  <span className="pill pill-teal">Code: {item.code}</span>
                </div>
                <p style={{ fontSize: '13px', color: '#475569', marginTop: '3px' }}>
                  {item.facilityName} · Collect by {formatExactLocalTime(item.expiresAt)}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <Link
                  to={`/r/${encodeURIComponent(item.id)}${item.secret ? `#${item.secret}` : ''}`}
                  className="btn-primary"
                  style={{ minHeight: '40px', padding: '6px 12px', fontSize: '13px' }}
                >
                  View <ArrowRight size={14} />
                </Link>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  aria-label={`Remove ${item.medicineName} from device list`}
                  className="btn-secondary"
                  style={{ minHeight: '40px', minWidth: '40px', padding: '6px 10px' }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

