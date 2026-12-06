import React, { useState, useEffect } from 'react';
import { apiClient } from '../services/api';
import { clerkAuthService } from '../services/clerkAuth';
import { useSafeUser, useSafeClerk } from './ClerkWrapper';
import {
  X, ShieldCheck, User, AlertCircle, ArrowRight, UserPlus, Lock, Mail, Building2, Phone, MapPin
} from 'lucide-react';

export default function AuthModal({ initialRole = 'patient', onClose, onSuccess }) {
  const { isSignedIn, user: clerkUser } = useSafeUser();
  const { signInWithGoogle } = useSafeClerk();

  const [isRegister, setIsRegister] = useState(false);
  const [selectedRole, setSelectedRole] = useState(initialRole === 'staff' ? 'staff' : 'patient'); // 'patient' | 'staff'

  // User credentials
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  // Facility-specific registration fields
  const [facilityName, setFacilityName] = useState('');
  const [facilityType, setFacilityType] = useState('private_pharmacy');
  const [facilityAddress, setFacilityAddress] = useState('');
  const [facilityPhone, setFacilityPhone] = useState('');
  const [facilityLat, setFacilityLat] = useState('');
  const [facilityLng, setFacilityLng] = useState('');
  const [geoDetecting, setGeoDetecting] = useState(false);
  const [geoStatus, setGeoStatus] = useState(null);

  const handleDetectGPS = async () => {
    setGeoDetecting(true);
    setGeoStatus('Detecting GPS location...');

    const tryBrowserGeo = () => {
      return new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(null),
          { timeout: 3500, enableHighAccuracy: false, maximumAge: 300000 }
        );
      });
    };

    try {
      const pos = await tryBrowserGeo();
      if (pos) {
        setFacilityLat(pos.lat.toFixed(6));
        setFacilityLng(pos.lng.toFixed(6));
        setGeoStatus(`✓ Device GPS: ${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}`);
        setGeoDetecting(false);
        return;
      }

      setGeoStatus('Resolving location coordinates...');
      const targetQuery = facilityAddress?.trim() || 'Gnana Bharathi, Bengaluru';
      const geo = await apiClient.geocode(targetQuery);
      if (geo && geo.latitude && geo.longitude) {
        setFacilityLat(geo.latitude.toFixed(6));
        setFacilityLng(geo.longitude.toFixed(6));
        setGeoStatus(`✓ Location Detected: ${geo.latitude.toFixed(4)}, ${geo.longitude.toFixed(4)} (${geo.fallback ? 'Bengaluru' : 'from Address'})`);
      } else {
        setFacilityLat('12.949300');
        setFacilityLng('77.506400');
        setGeoStatus('✓ GPS Set: 12.9493, 77.5064 (Bengaluru)');
      }
    } catch (err) {
      setFacilityLat('12.949300');
      setFacilityLng('77.506400');
      setGeoStatus('✓ GPS Set: 12.9493, 77.5064 (Gnana Bharathi)');
    } finally {
      setGeoDetecting(false);
    }
  };

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);

  // Auto-sync user if Google / Clerk session succeeds
  useEffect(() => {
    if (isSignedIn && clerkUser) {
      clerkAuthService.syncUserWithBackend(clerkUser, selectedRole, null)
        .then(syncedUser => {
          if (onSuccess) onSuccess(syncedUser);
          onClose();
        })
        .catch(err => {
          console.error('Session sync error:', err);
          setError('Synchronizing authentication failed. Please try again.');
        });
    }
  }, [isSignedIn, clerkUser, selectedRole]);

  // Handle Google Login
  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);

    try {
      if (signInWithGoogle) {
        await signInWithGoogle();
      } else {
        throw new Error('Google Sign-In is initializing. Please try username & password.');
      }
    } catch (err) {
      console.warn('Google sign-in:', err);
      const msg = err.errors?.[0]?.message || err.message || 'Google sign-in could not be completed';
      setError(msg);
      setGoogleLoading(false);
    }
  };

  // Handle Form Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername) {
      setError('Please enter your username or registered email');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    if (isRegister && selectedRole === 'staff' && !facilityName.trim()) {
      setError('Please provide your facility or dispensary name');
      return;
    }

    setSubmitting(true);

    try {
      if (isRegister) {
        const payload = {
          username: cleanUsername,
          password,
          name: name.trim() || undefined,
          email: email.trim() || undefined,
          role: selectedRole,
          facilityName: selectedRole === 'staff' ? facilityName.trim() : undefined,
          facilityType: selectedRole === 'staff' ? facilityType : undefined,
          facilityAddress: selectedRole === 'staff' ? facilityAddress.trim() : undefined,
          facilityPhone: selectedRole === 'staff' ? facilityPhone.trim() : undefined,
          facilityLat: selectedRole === 'staff' && facilityLat ? parseFloat(facilityLat) : undefined,
          facilityLng: selectedRole === 'staff' && facilityLng ? parseFloat(facilityLng) : undefined
        };

        const res = await apiClient.register(payload);
        if (onSuccess) onSuccess(res.user);
        onClose();
      } else {
        const res = await apiClient.login(cleanUsername, password);
        if (onSuccess) onSuccess(res.user);
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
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
        maxWidth: '480px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.3)',
        border: '1px solid #e2e8f0'
      }}>
        {/* Top Header */}
        <div style={{
          padding: '24px 28px 16px',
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
              background: selectedRole === 'staff' ? '#eff6ff' : '#ecfdf5',
              color: selectedRole === 'staff' ? '#1e40af' : '#064e3b',
              padding: '3px 10px',
              borderRadius: '999px',
              fontSize: '11px',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              marginBottom: '6px'
            }}>
              {selectedRole === 'staff' ? <Building2 size={13} /> : <ShieldCheck size={13} />}
              <span>{selectedRole === 'staff' ? 'Dispensary Staff Access' : 'Patient Discovery'}</span>
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.3px' }}>
              {isRegister
                ? (selectedRole === 'staff' ? 'Register Facility Account' : 'Create Patient Account')
                : 'Sign In to Swasthya'}
            </h2>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0 0', lineHeight: 1.4 }}>
              {isRegister
                ? (selectedRole === 'staff' ? 'Register your dispensary or pharmacy to upload inventory sheets via Excel.' : 'Track reservations and manage 4-hour holds.')
                : 'Sign in to access your saved holds and facility operations.'}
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
              color: '#64748b',
              transition: 'all 0.15s ease'
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '20px 28px 24px' }}>
          {/* Role Pathway Selector: Ask whether user is Patient or Facility Staff */}
          <div style={{ marginBottom: '18px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
              Select Account Type:
            </label>
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px',
              background: '#f1f5f9',
              padding: '4px',
              borderRadius: '12px'
            }}>
              <button
                type="button"
                onClick={() => setSelectedRole('patient')}
                style={{
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  background: selectedRole === 'patient' ? '#ffffff' : 'transparent',
                  color: selectedRole === 'patient' ? '#064e3b' : '#64748b',
                  boxShadow: selectedRole === 'patient' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <User size={14} color={selectedRole === 'patient' ? '#059669' : '#94a3b8'} />
                <span>Patient / Citizen</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('staff')}
                style={{
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  background: selectedRole === 'staff' ? '#ffffff' : 'transparent',
                  color: selectedRole === 'staff' ? '#1e40af' : '#64748b',
                  boxShadow: selectedRole === 'staff' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <Building2 size={14} color={selectedRole === 'staff' ? '#2563eb' : '#94a3b8'} />
                <span>Healthcare Facility</span>
              </button>
            </div>
          </div>

          {/* Error Notice */}
          {error && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fee2e2',
              color: '#b91c1c',
              padding: '10px 14px',
              borderRadius: '10px',
              fontSize: '12px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {/* Google Login Button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            style={{
              width: '100%',
              background: '#ffffff',
              border: '1.5px solid #cbd5e1',
              borderRadius: '12px',
              padding: '11px 16px',
              fontSize: '13px',
              fontWeight: 700,
              color: '#1e293b',
              cursor: googleLoading ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              transition: 'all 0.15s ease',
              marginBottom: '16px'
            }}
          >
            <svg width="17" height="17" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            <span>{googleLoading ? 'Connecting to Google...' : `Continue with Google (${selectedRole === 'staff' ? 'Staff' : 'Patient'})`}</span>
          </button>

          {/* Divider */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            margin: '14px 0',
            color: '#94a3b8',
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.5px'
          }}>
            <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
            <span style={{ padding: '0 10px' }}>OR USERNAME & PASSWORD</span>
            <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit}>
            {isRegister && (
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  {selectedRole === 'staff' ? 'Staff Full Name' : 'Full Name'}
                </label>
                <input
                  type="text"
                  placeholder={selectedRole === 'staff' ? 'e.g. Dr. Preeti Sharma' : 'e.g. Ramesh Kumar'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            )}

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Username or Email
              </label>
              <input
                type="text"
                required
                placeholder="Enter username or email address"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  fontSize: '13px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {isRegister && (
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Official Email Address (Optional)
                </label>
                <input
                  type="email"
                  placeholder="contact@facility.gov.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            )}

            {/* Facility Details (when registering as Staff) */}
            {isRegister && selectedRole === 'staff' && (
              <div style={{
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '12px',
                padding: '14px',
                marginBottom: '14px'
              }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#1e3a8a', marginBottom: '10px', textTransform: 'uppercase' }}>
                  🏥 Healthcare Facility Information
                </div>

                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>
                    Facility / Dispensary Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Indiranagar Community Health Centre"
                    value={facilityName}
                    onChange={(e) => setFacilityName(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>
                    Facility Category
                  </label>
                  <select
                    value={facilityType}
                    onChange={(e) => setFacilityType(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      background: '#ffffff',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="private_pharmacy">Retail Chemist & Pharmacy</option>
                    <option value="jan_aushadhi">Jan Aushadhi Kendra (Generic Medicines)</option>
                    <option value="phc">PHC Government Dispensary</option>
                    <option value="govt_hospital">24/7 Medical Shop</option>
                  </select>
                </div>

                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>
                    Shop Address & Area
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sri Omkara Pharmacy, Gnana Bharathi, Bengaluru"
                    value={facilityAddress}
                    onChange={(e) => setFacilityAddress(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* GPS Location Detector */}
                <div style={{ marginBottom: '10px', background: '#f8fafc', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>📍 GPS Pin (Google Maps)</span>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setFacilityLat('12.949267');
                          setFacilityLng('77.506354');
                          setGeoStatus('✓ Set to Sri Omkara (12.9493, 77.5064)');
                        }}
                        style={{
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          border: '1px solid #bfdbfe',
                          borderRadius: '6px',
                          padding: '2px 6px',
                          fontSize: '9px',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        📍 Sri Omkara Pin
                      </button>
                      <button
                        type="button"
                        onClick={handleDetectGPS}
                        disabled={geoDetecting}
                        style={{
                          background: '#059669',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '3px 8px',
                          fontSize: '10px',
                          fontWeight: 700,
                          cursor: geoDetecting ? 'wait' : 'pointer'
                        }}
                      >
                        {geoDetecting ? 'Detecting...' : 'Detect GPS'}
                      </button>
                    </div>
                  </div>
                  {geoStatus && (
                    <div style={{ fontSize: '10px', color: geoStatus.startsWith('✓') ? '#059669' : '#64748b', marginBottom: '4px', fontWeight: 600 }}>
                      {geoStatus}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      placeholder="Latitude"
                      value={facilityLat}
                      onChange={(e) => setFacilityLat(e.target.value)}
                      style={{ flex: 1, padding: '5px 8px', fontSize: '11px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
                    />
                    <input
                      type="text"
                      placeholder="Longitude"
                      value={facilityLng}
                      onChange={(e) => setFacilityLng(e.target.value)}
                      style={{ flex: 1, padding: '5px 8px', fontSize: '11px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>
                    Shop Contact Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. +91 98450 12345"
                    value={facilityPhone}
                    onChange={(e) => setFacilityPhone(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>
            )}

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Password
              </label>
              <input
                type="password"
                required
                placeholder="Enter password (min 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  fontSize: '13px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                width: '100%',
                background: selectedRole === 'staff' ? '#1e3a8a' : '#064e3b',
                color: '#ffffff',
                border: 'none',
                padding: '12px',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '14px',
                cursor: submitting ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: selectedRole === 'staff' ? '0 4px 12px rgba(30, 58, 138, 0.25)' : '0 4px 12px rgba(6, 78, 59, 0.2)',
                transition: 'all 0.15s ease'
              }}
            >
              {isRegister ? <UserPlus size={16} /> : <ArrowRight size={16} />}
              <span>
                {submitting
                  ? 'Authenticating...'
                  : isRegister
                    ? (selectedRole === 'staff' ? 'Register Facility & Staff Account' : 'Create Patient Account')
                    : 'Sign In'}
              </span>
            </button>
          </form>

          {/* Toggle between Login and Register */}
          <div style={{ marginTop: '14px', textAlign: 'center' }}>
            <button
              type="button"
              onClick={() => { setIsRegister(!isRegister); setError(null); }}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '12px',
                fontWeight: 700,
                color: selectedRole === 'staff' ? '#2563eb' : '#059669',
                cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              {isRegister
                ? 'Already have an account? Sign in here'
                : `Need an account? Register as ${selectedRole === 'staff' ? 'Facility' : 'Patient'} here`}
            </button>
          </div>

          {/* Continue without signing in */}
          <div style={{ marginTop: '12px', textAlign: 'center', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '12px',
                color: '#64748b',
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              Continue without signing in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
