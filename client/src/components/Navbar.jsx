import React from 'react';
import { Pill, Building2, Ticket, Globe, LogOut, Search, UserPlus, ShieldAlert } from 'lucide-react';
import { SafeUserButton, useSafeUser } from './ClerkWrapper';

export default function Navbar({
  t = {},
  currentRole,
  onSelectRole,
  currentLang,
  onSelectLang,
  user,
  onOpenAuth,
  onLogout
}) {
  const { user: clerkUser, isSignedIn: isClerkSignedIn } = useSafeUser();

  const activeUser = user || (isClerkSignedIn && clerkUser ? {
    id: clerkUser.id,
    name: clerkUser.fullName || clerkUser.firstName || clerkUser.primaryEmailAddress?.emailAddress?.split('@')[0] || 'User',
    email: clerkUser.primaryEmailAddress?.emailAddress || '',
    phone: clerkUser.primaryPhoneNumber?.phoneNumber || '',
    role: clerkUser.publicMetadata?.role || 'patient'
  } : null);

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
              {t.app_title || 'Swasthya (ಸ್ವಾಸ್ಥ್ಯ)'}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
              {t.tagline || 'Public Medicine & Hospital Availability'}
            </div>
          </div>
        </div>

        {/* Primary View Switcher */}
        <nav style={{
          display: 'flex',
          flexWrap: 'wrap',
          background: '#f1f5f9',
          padding: '3px',
          borderRadius: '10px',
          gap: '2px',
          border: '1px solid #e2e8f0'
        }}>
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
              color: currentRole === 'patient' || currentRole === 'landing' ? '#0f766e' : '#64748b',
              fontWeight: currentRole === 'patient' || currentRole === 'landing' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: currentRole === 'patient' || currentRole === 'landing' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
            }}
          >
            <Search size={14} />
            <span>{t.nav_medicines || 'Find Medicines & Tests'}</span>
          </button>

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
              color: currentRole === 'facility' ? '#0f766e' : '#64748b',
              fontWeight: currentRole === 'facility' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: currentRole === 'facility' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
            }}
          >
            <Building2 size={14} />
            <span>{t.nav_pharmacy || 'Pharmacy & Hospital Portal'}</span>
          </button>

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
              color: currentRole === 'holds' ? '#0f766e' : '#64748b',
              fontWeight: currentRole === 'holds' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: currentRole === 'holds' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
            }}
          >
            <Ticket size={14} />
            <span>{t.nav_holds || 'My Passes'}</span>
          </button>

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
                color: currentRole === 'admin' ? '#0f766e' : '#64748b',
                fontWeight: currentRole === 'admin' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: currentRole === 'admin' ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none'
              }}
            >
              <ShieldAlert size={14} />
              <span>{t.nav_admin || 'Admin'}</span>
            </button>
          )}
        </nav>

        {/* Right Section: Language & Account */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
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

          {activeUser ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                  {activeUser.name || activeUser.username}
                </span>
                <span style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: '999px',
                  marginTop: '1px',
                  background: activeUser.role === 'staff' ? '#eff6ff' : activeUser.role === 'admin' ? '#f1f5f9' : '#f0fdfa',
                  color: activeUser.role === 'staff' ? '#1e40af' : activeUser.role === 'admin' ? '#0f172a' : '#0f766e',
                  border: `1px solid ${activeUser.role === 'staff' ? '#bfdbfe' : activeUser.role === 'admin' ? '#cbd5e1' : '#99f6e4'}`
                }}>
                  {activeUser.role === 'staff' ? (t.role_staff || 'Facility Staff') : activeUser.role === 'admin' ? (t.role_admin || 'Admin') : (t.role_citizen || 'Public Citizen')}
                </span>
              </div>

              {isClerkSignedIn ? (
                <SafeUserButton afterSignOutUrl="/" />
              ) : (
                <button
                  onClick={onLogout}
                  title={t.nav_signout || 'Logout'}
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
                  <span>{t.nav_signout || 'Logout'}</span>
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                onClick={() => onOpenAuth?.(false)}
                className="btn-secondary"
                style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '8px' }}
              >
                <span>{t.nav_signin || 'Public Sign In'}</span>
              </button>
              <button
                onClick={() => onOpenAuth?.(true)}
                className="btn-primary"
                style={{ padding: '7px 12px', fontSize: '12px', borderRadius: '8px' }}
              >
                <UserPlus size={13} />
                <span>{t.nav_create_citizen || 'Create Citizen Account'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
