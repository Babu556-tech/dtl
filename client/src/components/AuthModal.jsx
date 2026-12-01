import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import { clerkAuthService } from '../services/clerkAuth';
import { useSafeUser, useSafeClerk } from './ClerkWrapper';
import {
  X, ShieldCheck, AlertCircle, ArrowRight, UserPlus, Building2
} from 'lucide-react';

export default function AuthModal({ t = {}, initialRegister = false, onClose, onSuccess, onSwitchToFacility }) {
  const { isSignedIn, user: clerkUser } = useSafeUser();
  const { isClerkAvailable, signInWithGoogle } = useSafeClerk();

  const [isRegister, setIsRegister] = useState(initialRegister);

  // Public / Citizen credentials strictly separated from Facility Staff
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isSignedIn && clerkUser) {
      clerkAuthService.syncUserWithBackend(clerkUser, 'patient', null)
        .then(syncedUser => {
          onSuccess?.(syncedUser);
          onClose?.();
        })
        .catch((err) => {
          setError(err?.message || 'Google session sync failed. Please use Public Sign In with username & password.');
        });
    }
  }, [isSignedIn, clerkUser]);

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      if (signInWithGoogle) {
        await signInWithGoogle();
      } else {
        throw new Error('Google Sign-In unavailable. Use username & password.');
      }
    } catch (err) {
      setError(err.errors?.[0]?.message || err.message || 'Google sign-in could not be completed');
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 3) {
      setError('Username must be at least 3 characters long');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        const res = await apiClient.register({
          username: cleanUsername,
          password,
          name: name.trim() || undefined,
          phone: phone.trim() || '',
          email: email.trim() || undefined,
          role: 'patient'
        });
        onSuccess?.(res.user);
        onClose?.();
      } else {
        // Strictly authenticate against 'patient' (or admin) — prevents Facility Staff from cross-logging here
        const res = await apiClient.login(cleanUsername, password, 'patient');
        onSuccess?.(res.user);
        onClose?.();
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.7)',
      backdropFilter: 'blur(6px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1300,
      padding: '16px'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '20px',
        maxWidth: '460px',
        width: '100%',
        maxHeight: '92vh',
        overflowY: 'auto',
        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.3)',
        border: '1px solid #e2e8f0'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 24px 16px',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f1f5f9'
        }}>
          <div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#ecfdf5',
              color: '#0f766e',
              padding: '3px 10px',
              borderRadius: '999px',
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              marginBottom: '6px'
            }}>
              <ShieldCheck size={13} />
              <span>{t.citizen_account_badge || 'Public / Citizen Account'}</span>
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              {isRegister ? (t.citizen_register_title || 'Create Citizen Account') : (t.citizen_signin_title || 'Public Citizen Sign In')}
            </h2>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0 0' }}>
              {isRegister
                ? (t.citizen_register_sub || 'Save your 4-hour medicine holds and track pickups across devices.')
                : (t.citizen_signin_sub || 'Sign in with your public citizen account.')}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '20px 24px 24px' }}>
          {/* Mode Tabs */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            background: '#f1f5f9',
            padding: '4px',
            borderRadius: '10px',
            marginBottom: '16px'
          }}>
            <button
              type="button"
              onClick={() => { setIsRegister(false); setError(null); }}
              style={{
                padding: '8px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                background: !isRegister ? '#ffffff' : 'transparent',
                color: !isRegister ? '#0f766e' : '#64748b',
                boxShadow: !isRegister ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setIsRegister(true); setError(null); }}
              style={{
                padding: '8px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                background: isRegister ? '#ffffff' : 'transparent',
                color: isRegister ? '#0f766e' : '#64748b',
                boxShadow: isRegister ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
              }}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              padding: '10px 12px',
              borderRadius: '10px',
              fontSize: '12px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {isClerkAvailable && (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleLoading}
                className="btn-secondary"
                style={{ width: '100%', padding: '10px', marginBottom: '12px' }}
              >
                <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
              </button>
              <div style={{ display: 'flex', alignItems: 'center', margin: '10px 0', color: '#94a3b8', fontSize: '11px', fontWeight: 600 }}>
                <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
                <span style={{ padding: '0 8px' }}>OR</span>
                <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {isRegister && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 9XXXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                {isRegister ? 'Username (min 3 characters)' : 'Username or Email'}
              </label>
              <input
                type="text"
                required
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="input-field"
              />
            </div>

            {isRegister && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Password
              </label>
              <input
                type="password"
                required
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary"
              style={{ width: '100%', padding: '11px', marginTop: '4px' }}
            >
              {isRegister ? <UserPlus size={16} /> : <ArrowRight size={16} />}
              <span>
                {submitting ? 'Please wait...' : isRegister ? 'Create Citizen Account' : 'Sign In as Citizen'}
              </span>
            </button>
          </form>

          {/* Clear Link to Separate Facility Staff Portal */}
          <div style={{
            marginTop: '16px',
            paddingTop: '14px',
            borderTop: '1px solid #f1f5f9',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>
              Are you a Pharmacy, Hospital, or Diagnostic Lab?
            </div>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onSwitchToFacility?.();
              }}
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                color: '#1e40af',
                padding: '7px 14px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Building2 size={14} />
              <span>Go to Pharmacy &amp; Hospital Portal</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
