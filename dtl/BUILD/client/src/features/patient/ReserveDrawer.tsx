import React, { useState } from 'react';
import { X, Minus, Plus, Clock, AlertTriangle, ShieldAlert } from 'lucide-react';
import { apiClient } from '../../services/api';
import { getTranslatedErrorMessage } from '../../lib/errorMessages';
import type { FacilityAvailabilityRow, MedicineInfo } from '../../types/domain';

interface ReserveDrawerProps {
  medicine: MedicineInfo;
  row: FacilityAvailabilityRow;
  t: Record<string, string>;
  onClose: () => void;
  onSuccess: (reservation: any, secret: string) => void;
}

export default function ReserveDrawer({ medicine, row, t, onClose, onSuccess }: ReserveDrawerProps) {
  const maxQty = Math.min(20, Math.max(1, row.available_quantity || 1));
  const [quantity, setQuantity] = useState(1);
  const [nickname, setNickname] = useState('');
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiClient.createReservation(
        row.facility_id,
        medicine.id,
        quantity,
        nickname,
        idempotencyKey
      );
      if (res?.reservation) {
        onSuccess(res.reservation, res.reservation.access_secret || '');
      }
    } catch (err: any) {
      setError(getTranslatedErrorMessage(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const totalPrice = row.unit_price !== null ? (row.unit_price * quantity).toFixed(2).replace(/\.00$/, '') : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reserve medicine"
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
      <form
        onSubmit={handleSubmit}
        className="card-surface"
        style={{ width: '100%', maxWidth: '460px', padding: '20px', display: 'grid', gap: '14px', maxHeight: '92vh', overflowY: 'auto' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
            {t.reserve_btn || 'Reserve medicine'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close reservation dialog" className="btn-secondary">
            <X size={18} />
          </button>
        </div>

        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', fontSize: '13px', display: 'grid', gap: '4px' }}>
          <strong style={{ fontSize: '15px', color: '#0f172a' }}>{medicine.brand_name} ({medicine.strength})</strong>
          <span style={{ color: '#334155' }}>Pack: {medicine.pack_size} · {row.facility.name}</span>
          <span style={{ color: '#0f766e', fontWeight: 700 }}>
            Available at counter: {row.available_quantity} pack(s)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#475569' }}>
            <Clock size={13} aria-hidden="true" /> Hold expires in 4 hours or pharmacy closing ({row.today_hours})
          </span>
        </div>

        {medicine.requires_prescription && (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '10px 12px', fontSize: '13px', color: '#92400e', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span><strong>Prescription required:</strong> Please carry your valid prescription when collecting at the counter.</span>
          </div>
        )}

        <div>
          <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
            Quantity (packs / units)
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label="Decrease quantity"
              className="btn-secondary"
              style={{ width: '44px' }}
            >
              <Minus size={16} />
            </button>
            <strong data-testid="reserve-quantity-value" style={{ fontSize: '18px', minWidth: '32px', textAlign: 'center' }}>
              {quantity}
            </strong>
            <button
              type="button"
              onClick={() => setQuantity(q => Math.min(maxQty, q + 1))}
              disabled={quantity >= maxQty}
              aria-label="Increase quantity"
              className="btn-secondary"
              style={{ width: '44px' }}
            >
              <Plus size={16} />
            </button>
            {totalPrice !== null && (
              <span style={{ marginLeft: 'auto', fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                Total: &#8377;{totalPrice}
              </span>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="res-nickname-input" style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
            Your name (optional, for pickup counter)
          </label>
          <input
            id="res-nickname-input"
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={40}
            placeholder="e.g. Ramesh"
            style={{ width: '100%', minHeight: '44px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '10px' }}
          />
          <p style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
            No phone number or account login required.
          </p>
        </div>

        {error && (
          <div role="alert" style={{ padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', color: '#991b1b', fontSize: '13px', fontWeight: 600, display: 'flex', gap: '8px' }}>
            <AlertTriangle size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1 }}>
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary" style={{ flex: 2 }}>
            {submitting ? 'Reserving...' : (t.reserve_btn || 'Reserve medicine')}
          </button>
        </div>
      </form>
    </div>
  );
}

