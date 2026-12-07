import React, { useState, useEffect, Suspense, lazy } from 'react';
import Navbar from './components/Navbar';
import PatientView from './views/PatientView';
import MyHoldsView from './views/MyHoldsView';
import { translations } from './i18n/translations';
import { apiClient } from './services/api';

const FacilityView = lazy(() => import('./views/FacilityView'));
const AdminView = lazy(() => import('./views/AdminView'));

function parseDeepLinkFromLocation() {
  const path = window.location.pathname || '/';
  const match = path.match(/^\/r\/([^/]+)$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    const secret = (window.location.hash || '').replace(/^#/, '');
    return { type: 'reservation', id, secret };
  }
  if (path === '/privacy') {
    return { type: 'privacy' };
  }
  return null;
}

export default function App() {
  const [deepLink, setDeepLink] = useState(() => parseDeepLinkFromLocation());
  const [currentRole, setCurrentRole] = useState(() => {
    const dl = parseDeepLinkFromLocation();
    if (dl?.type === 'reservation') return 'holds';
    if (dl?.type === 'privacy') return 'privacy';
    return 'patient';
  });
  const [currentLang, setCurrentLang] = useState(() => {
    try {
      const saved = localStorage.getItem('swasthya_lang');
      return saved && translations[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const [user, setUser] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('swasthya_lang', currentLang);
    } catch {}
    document.documentElement.lang = currentLang;
  }, [currentLang]);

  useEffect(() => {
    apiClient.getMeta()
      .then(meta => setDemoMode(Boolean(meta?.demo_mode)))
      .catch(() => {});

    const savedUser = apiClient.getUser();
    if (savedUser && !deepLink) {
      setUser(savedUser);
      if (savedUser.role === 'staff') setCurrentRole('facility');
      else if (savedUser.role === 'admin') setCurrentRole('admin');
    }

    const onHashOrPop = () => {
      const parsed = parseDeepLinkFromLocation();
      setDeepLink(parsed);
      if (parsed?.type === 'reservation') setCurrentRole('holds');
      else if (parsed?.type === 'privacy') setCurrentRole('privacy');
    };
    window.addEventListener('popstate', onHashOrPop);
    window.addEventListener('hashchange', onHashOrPop);
    return () => {
      window.removeEventListener('popstate', onHashOrPop);
      window.removeEventListener('hashchange', onHashOrPop);
    };
  }, []);

  const navigateRole = (role) => {
    if (role !== 'holds' && role !== 'privacy' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
      setDeepLink(null);
    }
    setCurrentRole(role);
  };

  const handleLogout = () => {
    apiClient.logout();
    setUser(null);
    navigateRole('patient');
  };

  const t = translations[currentLang] || translations.en;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
      {demoMode && (
        <div
          role="banner"
          data-testid="demo-mode-banner"
          style={{
            background: '#fef3c7',
            borderBottom: '2px solid #f59e0b',
            color: '#78350f',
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
        {currentRole === 'patient' && (
          <PatientView
            t={t}
            currentLang={currentLang}
            user={user}
            onLoginClick={(newUser) => setUser(newUser)}
            onNavigateFacility={() => navigateRole('facility')}
          />
        )}

        {currentRole === 'facility' && (
          <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: '#475569' }}>Loading Pharmacy Portal...</div>}>
            <FacilityView
              t={t}
              user={user}
              onUserLogin={(loggedInUser) => {
                setUser(loggedInUser);
                navigateRole('facility');
              }}
            />
          </Suspense>
        )}

        {currentRole === 'holds' && (
          <MyHoldsView
            t={t}
            deepLinkPass={deepLink?.type === 'reservation' ? deepLink : null}
            onNavigateSearch={() => navigateRole('patient')}
          />
        )}

        {currentRole === 'admin' && (
          <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: '#475569' }}>Loading Admin Portal...</div>}>
            <AdminView
              user={user}
              onUserLogin={(loggedInAdmin) => {
                setUser(loggedInAdmin);
                navigateRole('admin');
              }}
            />
          </Suspense>
        )}

        {currentRole === 'privacy' && (
          <section aria-label="Privacy Notice" style={{ maxWidth: '760px', margin: '32px auto', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '28px' }}>
            <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '12px' }}>Swasthya Privacy Notice</h1>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7, marginBottom: '12px' }}>
              <strong>Data Collected:</strong> Patients can search medicine availability and create 4-hour holds without an account or phone number. Only an optional pickup nickname, reservation code, SHA-256 secret hash, and normalized medicine search query (without personal identifiers) are recorded.
            </p>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7, marginBottom: '12px' }}>
              <strong>Purpose &amp; Retention:</strong> Hold records prevent duplicate counter sales while you travel; anonymized search metrics show unmet medicine demand. Automated retention runs daily to anonymize search events and expired/completed reservations after 90 days.
            </p>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7, marginBottom: '18px' }}>
              <strong>Contact:</strong> privacy@swasthya.local
            </p>
            <button type="button" onClick={() => navigateRole('patient')} className="btn-primary" style={{ padding: '10px 18px', borderRadius: '10px' }}>
              Back to Search
            </button>
          </section>
        )}
      </main>

      {showHelp && (
        <div role="dialog" aria-modal="true" aria-label="Swasthya Help" style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '16px', padding: '24px', maxWidth: '480px', width: '100%' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '10px' }}>Quick Help — Swasthya</h2>
            <ul style={{ fontSize: '13px', color: '#334155', lineHeight: 1.7, paddingLeft: '18px', marginBottom: '16px' }}>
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

      <footer style={{ background: '#ffffff', borderTop: '1px solid #e2e8f0', padding: '20px 16px', fontSize: '13px', color: '#475569' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '14px' }}>{t.app_title || 'Swasthya'}</div>
            <div style={{ fontSize: '12px', marginTop: '2px' }}>{t.footer_sub}</div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px', fontSize: '12px' }}>
            <button type="button" onClick={() => navigateRole('privacy')} style={{ background: 'none', border: 'none', color: '#0f766e', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', padding: '4px' }}>
              {t.privacy_notice_link || 'Privacy Notice'}
            </button>
            <button type="button" onClick={() => setShowHelp(true)} style={{ background: 'none', border: 'none', color: '#0f766e', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', padding: '4px' }}>
              {t.help_link || 'Help'}
            </button>
            <button type="button" onClick={() => navigateRole('admin')} style={{ background: 'none', border: 'none', color: '#0f766e', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', padding: '4px' }}>
              {t.nav_admin || 'Admin Panel'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
