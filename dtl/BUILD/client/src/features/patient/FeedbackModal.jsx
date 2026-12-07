import React, { useState } from 'react';
import { apiClient } from '../../services/api';
import { X, ThumbsUp, ThumbsDown, Star, CheckCircle, Shield } from 'lucide-react';

export default function FeedbackModal({ facility, reservation, onClose, onSuccess, t }) {
  const [wasAvailable, setWasAvailable] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.submitFeedback(
        facility.id,
        reservation?.id || null,
        wasAvailable,
        rating,
        comment
      );
      setSubmitted(true);
      if (onSuccess) onSuccess();
    } catch (err) {
      alert(err.message || 'Failed to submit feedback');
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
          background: '#f8fafc'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={18} color="#059669" />
            <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
              Verify Availability
            </h2>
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
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '24px' }}>
          {submitted ? (
            <div style={{ textAlign: 'center', padding: '20px 10px' }}>
              <CheckCircle size={48} color="#059669" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>Thank You!</h3>
              <p style={{ fontSize: '14px', color: '#64748b', marginTop: '6px' }}>
                Your feedback directly recalculates <strong>{facility?.name}'s</strong> trust score and keeps data authentic for other patients.
              </p>
              <button
                onClick={onClose}
                style={{
                  marginTop: '20px',
                  background: '#059669',
                  color: 'white',
                  border: 'none',
                  padding: '10px 24px',
                  borderRadius: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>{facility?.name}</div>
                <div style={{ fontSize: '13px', color: '#64748b' }}>{facility?.address}</div>
              </div>

              {/* The Core Trust Loop Question (System Design Section 9.2) */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '10px' }}>
                  Was the medicine actually in stock when you visited?
                </label>

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setWasAvailable(true)}
                    style={{
                      flex: 1,
                      padding: '14px',
                      borderRadius: '14px',
                      border: wasAvailable ? '2px solid #059669' : '1px solid #cbd5e1',
                      background: wasAvailable ? '#ecfdf5' : '#ffffff',
                      color: wasAvailable ? '#065f46' : '#64748b',
                      fontWeight: 700,
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      cursor: 'pointer'
                    }}
                  >
                    <ThumbsUp size={18} /> Yes, Available!
                  </button>

                  <button
                    type="button"
                    onClick={() => setWasAvailable(false)}
                    style={{
                      flex: 1,
                      padding: '14px',
                      borderRadius: '14px',
                      border: !wasAvailable ? '2px solid #ef4444' : '1px solid #cbd5e1',
                      background: !wasAvailable ? '#fef2f2' : '#ffffff',
                      color: !wasAvailable ? '#991b1b' : '#64748b',
                      fontWeight: 700,
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      cursor: 'pointer'
                    }}
                  >
                    <ThumbsDown size={18} /> No, Unavailable
                  </button>
                </div>
              </div>

              {/* Star Rating */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Overall Staff Experience
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '4px'
                      }}
                    >
                      <Star
                        size={26}
                        fill={star <= rating ? '#f59e0b' : 'none'}
                        color={star <= rating ? '#f59e0b' : '#cbd5e1'}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Comment */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Brief Note (Optional)
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="e.g., Medicine was ready, counter was quick, or pharmacist offered generic..."
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    fontFamily: 'inherit',
                    resize: 'none',
                    outline: 'none'
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  background: '#059669',
                  color: 'white',
                  border: 'none',
                  padding: '14px',
                  borderRadius: '14px',
                  fontWeight: 800,
                  fontSize: '15px',
                  cursor: 'pointer'
                }}
              >
                {submitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
