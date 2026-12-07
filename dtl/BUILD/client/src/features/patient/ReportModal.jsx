import React, { useState } from 'react';
import { apiClient } from '../../services/api';
import { X, AlertOctagon, CheckCircle } from 'lucide-react';

export default function ReportModal({ facility, medicine, onClose, onSuccess }) {
  const [reason, setReason] = useState('Stock shown in app was actually out of stock');
  const [customDetails, setCustomDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reported, setReported] = useState(false);

  const reportReasons = [
    'Stock shown in app was actually out of stock',
    'Facility was closed during posted working hours',
    'Facility refused to honor active reservation code',
    'Demanded unofficial payment / price mismatch',
    'Staff rude or uncooperative'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fullReason = customDetails ? `${reason} - ${customDetails}` : reason;
      await apiClient.submitReport(facility.id, medicine?.id || null, fullReason);
      setReported(true);
      if (onSuccess) onSuccess();
    } catch (err) {
      alert(err.message || 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.7)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1100,
      padding: '16px'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '24px',
        maxWidth: '480px',
        width: '100%',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#fef2f2'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertOctagon size={20} color="#dc2626" />
            <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#991b1b' }}>
              Report Inaccurate Information
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              background: '#fee2e2',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '24px' }}>
          {reported ? (
            <div style={{ textAlign: 'center', padding: '20px 10px' }}>
              <CheckCircle size={48} color="#059669" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>Report Submitted</h3>
              <p style={{ fontSize: '13px', color: '#64748b', marginTop: '6px' }}>
                Our health administration moderators will review this listing and temporarily apply trust penalties until the facility updates their inventory.
              </p>
              <button
                onClick={onClose}
                style={{
                  marginTop: '20px',
                  background: '#0f172a',
                  color: 'white',
                  border: 'none',
                  padding: '10px 24px',
                  borderRadius: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>{facility?.name}</div>
                {medicine && (
                  <div style={{ fontSize: '13px', color: '#dc2626', fontWeight: 600 }}>
                    Report concerning: {medicine.brand_name}
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  Select the issue
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {reportReasons.map((r, i) => (
                    <label
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: reason === r ? '2px solid #dc2626' : '1px solid #e2e8f0',
                        background: reason === r ? '#fef2f2' : '#ffffff',
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="radio"
                        name="reportReason"
                        checked={reason === r}
                        onChange={() => setReason(r)}
                      />
                      <span>{r}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Additional details (optional)
                </label>
                <textarea
                  value={customDetails}
                  onChange={(e) => setCustomDetails(e.target.value)}
                  placeholder="Provide any specific time or staff details..."
                  rows={2}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    fontFamily: 'inherit',
                    resize: 'none'
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  background: '#dc2626',
                  color: 'white',
                  border: 'none',
                  padding: '12px',
                  borderRadius: '12px',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer'
                }}
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
