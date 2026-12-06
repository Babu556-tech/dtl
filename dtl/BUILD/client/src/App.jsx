import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import PatientView from './views/PatientView';
import FacilityView from './views/FacilityView';
import MyHoldsView from './views/MyHoldsView';
import AdminView from './views/AdminView';
import { translations } from './i18n/translations';
import { apiClient } from './services/api';

export default function App() {
  const [currentRole, setCurrentRole] = useState('patient'); // 'patient' | 'facility' | 'holds'
  const [currentLang, setCurrentLang] = useState(() => {
    try {
      const saved = localStorage.getItem('swasthya_lang');
      return saved && translations[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  }); // 'en' | 'kn' | 'hi'
  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem('swasthya_lang', currentLang);
    } catch {}
    document.documentElement.lang = currentLang;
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
            onUserLogin={(loggedInAdmin) => {
              setUser(loggedInAdmin);
              setCurrentRole('admin');
            }}
          />
        )}
      </main>

      {/* Professional Product Footer */}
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
              {t.app_title || 'Swasthya (ಸ್ವಾಸ್ಥ್ಯ)'}
            </div>
            <div style={{ fontSize: '12px', marginTop: '2px' }}>
              {t.footer_sub || 'Hyper-Localized Public Healthcare Medicine Availability & Concurrency Platform'}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', fontSize: '12px' }}>
            <span>{t.footer_mongo || 'Real MongoDB Persistence'}</span>
            <span>•</span>
            <span>{t.footer_no_mock || 'No Pre-Canned Mock Data'}</span>
            <span>•</span>
            <button
              type="button"
              onClick={() => setCurrentRole('admin')}
              style={{
                background: 'none',
                border: 'none',
                color: '#0f766e',
                fontWeight: 600,
                cursor: 'pointer',
                textDecoration: 'underline',
                fontSize: '12px',
                padding: 0
              }}
            >
              {t.nav_admin || 'Admin Panel'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
