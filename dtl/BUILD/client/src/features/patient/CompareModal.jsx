import React from 'react';
import { X, Phone, Ticket, Clock, ShieldCheck, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

export default function CompareModal({ items = [], onClose, onReserve }) {
  if (!items || items.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare Pharmacies Side by Side"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9998,
        padding: '16px'
      }}
    >
      <div style={{
        background: '#ffffff',
        borderRadius: '20px',
        width: '100%',
        maxWidth: '920px',
        maxHeight: '90vh',
        overflowY: 'auto',
        border: '1px solid #e2e8f0',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
      }}>
        <div style={{
          padding: '18px 22px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Side-by-Side Pharmacy Comparison ({items.length}/3)
            </h2>
            <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              Compare freshness, unit price, opening hours, and reliability before reserving.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            style={{
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '20px', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '10px', color: '#475569', width: '160px' }}>Criteria</th>
                {items.map((item, i) => (
                  <th key={item.inventory_id || i} style={{ padding: '10px', color: '#0f172a', minWidth: '200px' }}>
                    <div style={{ fontWeight: 800 }}>{item.facility?.name || 'Pharmacy'}</div>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>{item.medicine?.brand_name} ({item.medicine?.strength})</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px', fontWeight: 700, color: '#475569' }}>Availability</td>
                {items.map((item, i) => (
                  <td key={i} style={{ padding: '10px' }}>
                    {item.availability_state === 'reservable' ? (
                      <span className="badge-instock"><CheckCircle2 size={12} /> Reservable ({item.available_quantity} left)</span>
                    ) : item.availability_state === 'out_of_stock' ? (
                      <span className="badge-outofstock"><XCircle size={12} /> Out of Stock</span>
                    ) : (
                      <span className="badge-low"><AlertTriangle size={12} /> {item.freshness === 'stale' ? 'Stale — Call first' : 'Needs Confirmation'}</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px', fontWeight: 700, color: '#475569' }}>Last Verification</td>
                {items.map((item, i) => (
                  <td key={i} style={{ padding: '10px', color: '#0f172a' }}>
                    <div style={{ fontWeight: 600 }}>{item.freshness_label || 'Unknown'}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {item.last_verified_at ? new Date(item.last_verified_at).toLocaleString() : 'Not verified'}
                    </div>
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px', fontWeight: 700, color: '#475569' }}>Price & Pack Basis</td>
                {items.map((item, i) => (
                  <td key={i} style={{ padding: '10px' }}>
                    <div style={{ fontWeight: 800, color: '#0f172a' }}>
                      {item.unit_price === 0 ? 'Free / ₹0' : (item.unit_price !== null && item.unit_price !== undefined ? `₹${item.unit_price}` : '—')}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {item.medicine?.pack_size || '10 units'}
                      {item.price_per_unit !== null && item.price_per_unit !== undefined ? ` (₹${item.price_per_unit}/unit)` : ''}
                    </div>
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px', fontWeight: 700, color: '#475569' }}>Opening Hours</td>
                {items.map((item, i) => (
                  <td key={i} style={{ padding: '10px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: item.is_open ? '#065f46' : '#991b1b' }}>
                      <Clock size={12} /> {item.is_open ? 'Open' : 'Closed'} • {item.today_hours || 'See store'}
                    </div>
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px', fontWeight: 700, color: '#475569' }}>Distance</td>
                {items.map((item, i) => (
                  <td key={i} style={{ padding: '10px', fontWeight: 600 }}>
                    {item.distance_km !== null && item.distance_km !== undefined ? `${item.distance_km} km` : '—'}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '10px', fontWeight: 700, color: '#475569' }}>Reliability</td>
                {items.map((item, i) => (
                  <td key={i} style={{ padding: '10px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#1e40af', fontWeight: 600 }}>
                      <ShieldCheck size={13} />
                      {item.facility?.reliability?.label || 'Insufficient feedback (0)'}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td style={{ padding: '10px', fontWeight: 700, color: '#475569' }}>Action</td>
                {items.map((item, i) => (
                  <td key={i} style={{ padding: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {item.facility?.phone && (
                        <a
                          href={`tel:${item.facility.phone}`}
                          className="btn-secondary"
                          style={{ padding: '6px 10px', borderRadius: '8px', fontSize: '12px' }}
                        >
                          <Phone size={13} /> Call pharmacy
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={item.availability_state !== 'reservable'}
                        onClick={() => {
                          onClose();
                          onReserve(item);
                        }}
                        className="btn-primary"
                        style={{
                          padding: '8px 12px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          minHeight: '38px',
                          opacity: item.availability_state === 'reservable' ? 1 : 0.45,
                          cursor: item.availability_state === 'reservable' ? 'pointer' : 'not-allowed'
                        }}
                      >
                        <Ticket size={13} /> Reserve Hold
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

