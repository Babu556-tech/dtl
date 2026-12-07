import React from 'react';
import { Pill, Building2, Ticket, Globe, LogOut, Search, ShieldCheck } from 'lucide-react';

export default function Navbar({
  currentRole,
  onSelectRole,
  currentLang,
  onSelectLang,
  user,
  onLogout,
  t
}) {
  const activeUser = user || null;

  return (
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 1000,
      background: '#ffffff',
      borderBottom: '1px solid #e2e8f0',
      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)'
    }}>
      <div style={{
        maxWidth: '1240px',
        margin: '0 auto',
        padding: '12px 16px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px'
      }}>
        {/* Brand Logo & Name */}
        <div
          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
          onClick={() => onSelectRole('patient')}
        >
          <div style={{
            background: '#0f766e',
            color: '#ffffff',
            borderRadius: '10px',
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 6px rgba(15, 118, 110, 0.25)'
          }}>
            <Pill size={20} />
          </div>
          <div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.3px', lineHeight: 1.1 }}>
              {t?.brand_name || 'Swasthya'}
            </div>
            <div style={{ fontSize: '11px', color: '#475569', fontWeight: 500 }}>
              {t?.brand_sub || 'Hospital & Pharmacy Availability'}
            </div>
          </div>
        </div>

        {/* Primary View Switcher */}
        <nav style={{
          display: 'flex',
          background: '#f1f5f9',
          padding: '3px',
          borderRadius: '10px',
          gap: '2px',
          border: '1px solid #e2e8f0'
        }}>
          {/* Find Medicines & Tests */}
          <button
            onClick={() => onSelectRole('patient')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '8px',
              border: 'none',
              background: currentRole === 'patient' || currentRole === 'landing' ? '#ffffff' : 'transparent',
              color: currentRole === 'patient' || currentRole === 'landing' ? '#0f766e' : '#475569',
              fontWeight: currentRole === 'patient' || currentRole === 'landing' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: currentRole === 'patient' || currentRole === 'landing' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
            }}
          >
            <Search size={14} />
            <span>{import.meta.env.VITE_ENABLE_DIAGNOSTICS === 'true' ? (t?.nav_find_meds_tests || 'Find Medicines & Tests') : (t?.nav_medicines || 'Find Medicines')}</span>
          </button>

          {/* Pharmacy & Hospital Portal */}
          <button
            onClick={() => onSelectRole('facility')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '8px',
              border: 'none',
              background: currentRole === 'facility' ? '#ffffff' : 'transparent',
              color: currentRole === 'facility' ? '#0f766e' : '#475569',
              fontWeight: currentRole === 'facility' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: currentRole === 'facility' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
            }}
          >
            <Building2 size={14} />
            <span>{t?.nav_facility_portal || 'Pharmacy & Hospital Portal'}</span>
          </button>

          {/* My Passes & Tokens */}
          <button
            onClick={() => onSelectRole('holds')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '8px',
              border: 'none',
              background: currentRole === 'holds' ? '#ffffff' : 'transparent',
              color: currentRole === 'holds' ? '#0f766e' : '#475569',
              fontWeight: currentRole === 'holds' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: currentRole === 'holds' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
            }}
          >
            <Ticket size={14} />
            <span>{t?.nav_my_passes || 'My Passes'}</span>
          </button>

          {/* Admin Portal (shown when signed in as seeded admin) */}
          {activeUser?.role === 'admin' && (
            <button
              onClick={() => onSelectRole('admin')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                background: currentRole === 'admin' ? '#ffffff' : 'transparent',
                color: currentRole === 'admin' ? '#0284c7' : '#475569',
                fontWeight: currentRole === 'admin' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: currentRole === 'admin' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
              }}
            >
              <ShieldCheck size={14} />
              <span>{t?.nav_admin || 'Admin Panel'}</span>
            </button>
          )}
        </nav>

        {/* Right Section: Language & Account */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Language Selector */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '4px 8px'
          }}>
            <Globe size={13} color="#0f766e" />
            <select
              aria-label="Select Language"
              value={currentLang}
              onChange={(e) => onSelectLang(e.target.value)}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '12px',
                fontWeight: 600,
                color: '#334155',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>

          {/* User Account / Login */}
          {activeUser ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                  {activeUser.name || activeUser.username}
                </span>
                <span style={{ fontSize: '10px', color: '#475569', textTransform: 'capitalize' }}>
                  {activeUser.role === 'staff' ? (t?.role_pharmacist || 'Pharmacist') : (t?.role_citizen || 'Citizen')}
                </span>
              </div>

                <button
                  onClick={onLogout}
                  title={t?.nav_signout || 'Sign Out'}
                  style={{
                    background: '#f1f5f9',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '6px 10px',
                    cursor: 'pointer',
                    color: '#475569',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <LogOut size={13} />
                  <span>{t?.nav_signout || 'Logout'}</span>
                </button>
            </div>
          ) : (
            <button
              onClick={() => onSelectRole('facility')}
              style={{
                background: '#0f766e',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Building2 size={13} />
              <span>{t?.nav_chemist_login || 'Hospital / Chemist Login'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
