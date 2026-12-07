import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Navbar from './shared/Navbar';
import PatientView from './features/patient/PatientView';
import MyHoldsView from './features/patient/MyHoldsView';
import { translations } from './shared/translations';
import { apiClient } from './shared/api';
import { COLORS, RADII } from './design-system/tokens';

const FacilityView = lazy(() => import('./features/pharmacy/FacilityView'));
const AdminView = lazy(() => import('./features/admin/AdminView'));

function deriveRoleFromPath(pathname) {
  if (pathname.startsWith('/pharmacy')) return 'facility';
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/holds') || pathname.startsWith('/r/')) return 'holds';
  if (pathname.startsWith('/privacy')) return 'privacy';
  return 'patient';
}

function ReservationPassRoute({ t, onNavigateSearch }) {
  const { id } = useParams();
  const location = useLocation();
  const secret = (location.hash || '').replace(/^#/, '');
  return (
    <MyHoldsView
      t={t}
      deepLinkPass={id ? { type: 'reservation', id: decodeURIComponent(id), secret } : null}
      onNavigateSearch={onNavigateSearch}
    />
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentRole = deriveRoleFromPath(location.pathname);

  const [currentLang, setCurrentLang] = useState(() => {
    try {
      const saved = localStorage.getItem('swasthya_lang');
      return saved && translations[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const [user, setUser] = useState(() => apiClient.getUser());
  const [showHelp, setShowHelp] = useState(false);

  const { data: metaData } = useQuery({
    queryKey: ['meta'],
    queryFn: () => apiClient.getMeta(),
    staleTime: 60_000,
  });
  const demoMode = Boolean(metaData?.demo_mode);

  useEffect(() => {
    try {
      localStorage.setItem('swasthya_lang', currentLang);
    } catch {}
    document.documentElement.lang = currentLang;
  }, [currentLang]);

  useEffect(() => {
    const savedUser = apiClient.getUser();
    if (savedUser && location.pathname === '/') {
      if (savedUser.role === 'staff') navigate('/pharmacy', { replace: true });
      else if (savedUser.role === 'admin') navigate('/admin', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigateRole = (role) => {
    if (role === 'facility') navigate('/pharmacy');
    else if (role === 'admin') navigate('/admin');
    else if (role === 'holds') navigate('/holds');
    else if (role === 'privacy') navigate('/privacy');
    else navigate('/');
  };

  const handleLogout = () => {
    apiClient.logout();
    setUser(null);
    navigate('/');
  };

  const t = translations[currentLang] || translations.en;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: COLORS.surfaceBg }}>
      {demoMode && (
        <div
          role="banner"
          data-testid="demo-mode-banner"
          style={{
            background: COLORS.demoBannerBg,
            borderBottom: `2px solid ${COLORS.demoBannerBorder}`,
            color: COLORS.demoBannerText,
            textAlign: 'center',
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: 800
          }}
        >
          DEMO MODE – Simulated pharmacies, prices and inventory. Not live availability.
        </div>
      )}

      <Navbar
        t={t}
        currentLang={currentLang}
        onSelectLang={(lang) => setCurrentLang(lang)}
        currentRole={currentRole}
        onSelectRole={navigateRole}
        user={user}
        onLogout={handleLogout}
      />

      <main style={{ flex: 1, paddingBottom: '48px' }}>
        <Routes>
          <Route
            path="/"
            element={
              <PatientView
                t={t}
                currentLang={currentLang}
                user={user}
                onLoginClick={(newUser) => setUser(newUser)}
                onNavigateFacility={() => navigate('/pharmacy')}
              />
            }
          />
          <Route
            path="/holds"
            element={
              <MyHoldsView
                t={t}
                deepLinkPass={null}
                onNavigateSearch={() => navigate('/')}
              />
            }
          />
          <Route
            path="/r/:id"
            element={<ReservationPassRoute t={t} onNavigateSearch={() => navigate('/')} />}
          />
          <Route
            path="/pharmacy"
            element={
              <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: COLORS.textMuted }}>Loading Pharmacy Portal...</div>}>
                <FacilityView
                  t={t}
                  user={user}
                  onUserLogin={(loggedInUser) => {
                    setUser(loggedInUser);
                    navigate('/pharmacy');
                  }}
                />
              </Suspense>
            }
          />
          <Route
            path="/admin"
            element={
              <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: COLORS.textMuted }}>Loading Admin Portal...</div>}>
                <AdminView
                  user={user}
                  onUserLogin={(loggedInAdmin) => {
                    setUser(loggedInAdmin);
                    navigate('/admin');
                  }}
                />
              </Suspense>
            }
          />
          <Route
            path="/privacy"
            element={
              <section aria-label="Privacy Notice" style={{ maxWidth: '760px', margin: '32px auto', background: COLORS.surfaceCard, border: `1px solid ${COLORS.borderSubtle}`, borderRadius: RADII.lg, padding: '28px' }}>
                <h1 style={{ fontSize: '22px', fontWeight: 800, color: COLORS.textPrimary, marginBottom: '12px' }}>Swasthya Privacy Notice</h1>
                <p style={{ fontSize: '14px', color: COLORS.textSecondary, lineHeight: 1.7, marginBottom: '12px' }}>
                  <strong>Data Collected:</strong> Patients can search medicine availability and create 4-hour holds without an account or phone number. Only an optional pickup nickname, reservation code, SHA-256 secret hash, and normalized medicine search query (without personal identifiers) are recorded.
                </p>
                <p style={{ fontSize: '14px', color: COLORS.textSecondary, lineHeight: 1.7, marginBottom: '12px' }}>
                  <strong>Purpose &amp; Retention:</strong> Hold records prevent duplicate counter sales while you travel; anonymized search metrics show unmet medicine demand. Automated retention runs daily to anonymize search events and expired/completed reservations after 90 days.
                </p>
                <p style={{ fontSize: '14px', color: COLORS.textSecondary, lineHeight: 1.7, marginBottom: '18px' }}>
                  <strong>Contact:</strong> privacy@swasthya.local
                </p>
                <button type="button" onClick={() => navigate('/')} className="btn-primary" style={{ padding: '10px 18px', borderRadius: '10px' }}>
                  Back to Search
                </button>
              </section>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {showHelp && (
        <div role="dialog" aria-modal="true" aria-label="Swasthya Help" style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
          <div style={{ background: COLORS.surfaceCard, borderRadius: RADII.lg, padding: '24px', maxWidth: '480px', width: '100%' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '10px' }}>Quick Help — Swasthya</h2>
            <ul style={{ fontSize: '13px', color: COLORS.textSecondary, lineHeight: 1.7, paddingLeft: '18px', marginBottom: '16px' }}>
              <li><strong>Freshness:</strong> Holds are allowed only on stock physically verified under 24 hours ago.</li>
              <li><strong>Closing Cap:</strong> Holds expire in 4 hours or at today&apos;s pharmacy closing time, whichever is sooner.</li>
              <li><strong>Privacy:</strong> Save your <code>/r/...#secret</code> link to view or cancel a hold on another phone.</li>
            </ul>
            <button type="button" onClick={() => setShowHelp(false)} className="btn-primary" style={{ width: '100%', borderRadius: '10px' }}>
              Close Help
            </button>
          </div>
        </div>
      )}

      <footer style={{ background: COLORS.surfaceCard, borderTop: `1px solid ${COLORS.borderSubtle}`, padding: '20px 16px', fontSize: '13px', color: COLORS.textMuted }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <div style={{ fontWeight: 800, color: COLORS.textPrimary, fontSize: '14px' }}>{t.app_title || 'Swasthya'}</div>
            <div style={{ fontSize: '12px', marginTop: '2px' }}>{t.footer_sub}</div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px', fontSize: '12px' }}>
            <button type="button" onClick={() => navigate('/privacy')} style={{ background: 'none', border: 'none', color: COLORS.brandPrimary, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', padding: '4px' }}>
              {t.privacy_notice_link || 'Privacy Notice'}
            </button>
            <button type="button" onClick={() => setShowHelp(true)} style={{ background: 'none', border: 'none', color: COLORS.brandPrimary, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', padding: '4px' }}>
              {t.help_link || 'Help'}
            </button>
            <button type="button" onClick={() => navigate('/admin')} style={{ background: 'none', border: 'none', color: COLORS.brandPrimary, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', padding: '4px' }}>
              {t.nav_admin || 'Admin Panel'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
