import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import PatientView from './views/PatientView';
import FacilityView from './views/FacilityView';
import MyHoldsView from './views/MyHoldsView';
import AdminView from './views/AdminView';
import AuthModal from './components/AuthModal';
import DesignThinkingPhase4Modal from './components/DesignThinkingPhase4Modal';
import { translations } from './i18n/translations';
import { apiClient } from './services/api';

export default function App() {
  const [currentRole, setCurrentRole] = useState('patient'); // 'patient' | 'facility' | 'holds' | 'admin'
  const [currentLang, setCurrentLang] = useState(() => {
    try {
      const saved = localStorage.getItem('swasthya_lang');
      return saved && ['en', 'kn', 'hi'].includes(saved) ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authStartRegister, setAuthStartRegister] = useState(false);
  const [showPhase4Modal, setShowPhase4Modal] = useState(false);

  // Persist selected language and sync document lang attribute
  useEffect(() => {
    try {
      localStorage.setItem('swasthya_lang', currentLang);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLang;
    }
  }, [currentLang]);

  // Initialize user profile on load if stored
  useEffect(() => {
    const savedUser = apiClient.getUser();
    if (savedUser) {
      setUser(savedUser);
      if (savedUser.role === 'staff') setCurrentRole('facility');
      else if (savedUser.role === 'admin') setCurrentRole('admin');
    }
  }, []);

  const handleOpenAuth = (startRegister = false) => {
    setAuthStartRegister(startRegister);
    setShowAuthModal(true);
  };

  const handleAuthSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    if (loggedInUser?.role === 'staff') setCurrentRole('facility');
    else if (loggedInUser?.role === 'admin') setCurrentRole('admin');
  };

  const handleLogout = () => {
    apiClient.logout();
    setUser(null);
    setCurrentRole('patient');
  };

  const t = translations[currentLang] || translations.en;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
      {/* Top Navigation */}
      <Navbar
        t={t}
        currentLang={currentLang}
        onSelectLang={(lang) => setCurrentLang(lang)}
        currentRole={currentRole}
        onSelectRole={(role) => setCurrentRole(role)}
        user={user}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      {/* Main View Router */}
      <main style={{ flex: 1, paddingBottom: '40px' }}>
        {currentRole === 'patient' && (
          <PatientView
            t={t}
            currentLang={currentLang}
            user={user}
            onLoginClick={(newUser) => setUser(newUser)}
            onOpenAuth={handleOpenAuth}
            onNavigateFacility={() => setCurrentRole('facility')}
          />
        )}

        {currentRole === 'facility' && (
          <FacilityView
            t={t}
            user={user}
            onUserLogin={(loggedInUser) => {
              setUser(loggedInUser);
              setCurrentRole('facility');
            }}
            onLogout={() => {
              apiClient.logout();
              setUser(null);
            }}
            onNavigatePublic={() => setCurrentRole('patient')}
          />
        )}

        {currentRole === 'holds' && (
          <MyHoldsView
            t={t}
            onNavigateSearch={() => setCurrentRole('patient')}
          />
        )}

        {currentRole === 'admin' && (
          <AdminView
            user={user}
            onUserLogin={handleAuthSuccess}
          />
        )}
      </main>

      {/* Product Footer */}
      <footer style={{
        background: '#ffffff',
        borderTop: '1px solid #e2e8f0',
        padding: '24px 16px',
        fontSize: '13px',
        color: '#64748b'
      }}>
        <div style={{
          maxWidth: '1240px',
          margin: '0 auto',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px'
        }}>
          <div>
            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '14px' }}>
              Swasthya (ಸ್ವಾಸ್ಥ್ಯ)
            </div>
            <div style={{ fontSize: '12px', marginTop: '2px' }}>
              {t.footer_tagline}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', fontSize: '12px' }}>
            <span>{t.footer_live_db}</span>
            <span>•</span>
            <button
              onClick={() => handleOpenAuth(true)}
              style={{
                background: 'none',
                border: 'none',
                color: '#0f766e',
                fontWeight: 600,
                cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              {t.footer_create_account}
            </button>
            <span>•</span>
            <button
              onClick={() => setShowPhase4Modal(true)}
              style={{
                background: 'none',
                border: 'none',
                color: '#0f766e',
                fontWeight: 600,
                cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              {t.footer_dtl_docs}
            </button>
          </div>
        </div>
      </footer>

      {/* Auth Modal (Strictly Public / Citizen Login & Registration) */}
      {showAuthModal && (
        <AuthModal
          t={t}
          initialRegister={authStartRegister}
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
          onSwitchToFacility={() => {
            setShowAuthModal(false);
            setCurrentRole('facility');
          }}
        />
      )}

      {/* DTL Phase 4 Modal */}
      {showPhase4Modal && (
        <DesignThinkingPhase4Modal
          onClose={() => setShowPhase4Modal(false)}
          onNavigateRole={(role) => {
            setShowPhase4Modal(false);
            setCurrentRole(role);
          }}
        />
      )}
    </div>
  );
}
