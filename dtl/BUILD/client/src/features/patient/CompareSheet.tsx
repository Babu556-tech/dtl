import React from 'react';
import { X, PhoneCall } from 'lucide-react';
import { StockStatusPill, FreshnessPill } from '../../components/StatusPill';
import type { FacilityAvailabilityRow, MedicineInfo } from '../../types/domain';

interface CompareSheetProps {
  medicine: MedicineInfo;
  rows: FacilityAvailabilityRow[];
  onClose: () => void;
  onReserve: (row: FacilityAvailabilityRow) => void;
}

export default function CompareSheet({ medicine, rows, onClose, onReserve }: CompareSheetProps) {
  if (!rows.length) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare Pharmacies"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        background: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px'
      }}
    >
      <div
        className="card-surface"
        style={{
          width: '100%',
          maxWidth: '820px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '20px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>Compare Pharmacies ({rows.length}/3)</h2>
            <p style={{ fontSize: '13px', color: '#475569' }}>
              {medicine.brand_name} ({medicine.strength} · {medicine.pack_size})
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close comparison" className="btn-secondary" style={{ minWidth: '44px' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {rows.map((r) => (
            <div key={r.facility_id} className="card-surface" style={{ padding: '14px', display: 'grid', gap: '10px', background: '#f8fafc' }}>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>{r.facility.name}</h3>
                <p style={{ fontSize: '12px', color: '#475569' }}>{r.facility.locality || r.facility.address}</p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                <StockStatusPill status={r.stock_status} />
                <FreshnessPill freshness={r.freshness} lastVerifiedAt={r.last_verified_at} />
              </div>

              <div style={{ fontSize: '13px', display: 'grid', gap: '4px', color: '#334155' }}>
                <div><strong>Price:</strong> {r.unit_price !== null ? `\u20B9${r.unit_price} / ${medicine.pack_size}` : 'Unknown'}</div>
                {r.price_per_unit !== null && <div><strong>Per unit:</strong> &#8377;{r.price_per_unit}/unit</div>}
                <div><strong>Available:</strong> {r.quantity !== null ? `${r.available_quantity} units` : 'Not tracked'}</div>
                <div><strong>Hours:</strong> {r.today_hours}</div>
                <div><strong>Distance:</strong> {r.distance_km !== null ? `${r.distance_km} km` : '—'}</div>
                <div><strong>Feedback:</strong> {r.facility.reliability.label}</div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                {r.facility.phone && (
                  <a href={`tel:${r.facility.phone}`} className="btn-secondary" style={{ flex: 1 }}>
                    <PhoneCall size={14} aria-hidden="true" /> Call
                  </a>
                )}
                {r.can_reserve && (
                  <button
                    type="button"
                    onClick={() => { onClose(); onReserve(r); }}
                    className="btn-primary"
                    style={{ flex: 1 }}
                  >
                    Reserve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

