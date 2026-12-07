import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Search, CalendarCheck2, Building2, Stethoscope, Menu, WifiOff, Globe, Pill } from 'lucide-react';
import { COLORS } from '../design-system/tokens';
import type { LanguageCode } from '../types/domain';

interface AppShellProps {
  children: React.ReactNode;
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  online: boolean;
  t: Record<string, string>;
}

export default function AppShell({ children, lang, onChangeLang, online, t }: AppShellProps) {
  const location = useLocation();

  const navItems = [
    { to: '/', label: t.nav_search || 'Search', icon: Search, isActive: (p: string) => p === '/' || p.startsWith('/search') || p.startsWith('/medicine/') },
    { to: '/reservations', label: t.nav_reservations || 'Reservations', icon: CalendarCheck2, isActive: (p: string) => p.startsWith('/reservations') || p.startsWith('/r/') },
    { to: '/pharmacies', label: t.nav_pharmacies || 'Pharmacies', icon: Building2, isActive: (p: string) => p.startsWith('/pharmacies') },
    { to: '/services', label: t.nav_services || 'Services', icon: Stethoscope, isActive: (p: string) => p.startsWith('/services') },
    { to: '/more', label: t.nav_more || 'More', icon: Menu, isActive: (p: string) => p.startsWith('/more') || p.startsWith('/privacy') || p.startsWith('/about') }
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: COLORS.surfaceBg }}>
      {/* Clean Top Bar (Brand + 4 Desktop Links + Language Switcher; NO staff/admin links) */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 1000,
          background: '#ffffff',
          borderBottom: `1px solid ${COLORS.borderSubtle}`,
          padding: '0 16px'
        }}
      >
        <div
          style={{
            maxWidth: '1080px',
            margin: '0 auto',
            minHeight: '58px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <NavLink
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              textDecoration: 'none',
              color: COLORS.textPrimary
            }}
          >
            <span
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: COLORS.brandPrimary,
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Pill size={18} aria-hidden="true" />
            </span>
            <span>
              <span style={{ display: 'block', fontWeight: 800, fontSize: '16px', lineHeight: 1.1 }}>Swasthya</span>
              <span style={{ display: 'block', fontSize: '11px', color: COLORS.textMuted, fontWeight: 600 }}>Medicine Availability</span>
            </span>
          </NavLink>

          <nav className="desktop-nav-links" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.isActive(location.pathname);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    textDecoration: 'none',
                    fontSize: '14px',
                    fontWeight: active ? 700 : 600,
                    minHeight: '44px',
                    background: active ? '#f0fdfa' : 'transparent',
                    color: active ? '#0f766e' : '#334155'
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Globe size={15} color="#475569" aria-hidden="true" />
            <select
              aria-label="Select Language"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                padding: '6px 8px',
                fontSize: '13px',
                fontWeight: 600,
                background: '#ffffff',
                color: '#0f172a',
                minHeight: '36px'
              }}
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
        </div>
      </header>

      {!online && (
        <div
          role="status"
          style={{
            background: '#fef3c7',
            borderBottom: '1px solid #f59e0b',
            color: '#78350f',
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}
        >
          <WifiOff size={15} aria-hidden="true" />
          <span>{t.offline_banner || 'You are offline. Showing cached details only.'}</span>
        </div>
      )}

      <main className="patient-main-pad" style={{ flex: 1 }}>
        {children}
      </main>

      {/* Mobile Bottom Navigation (5 destinations, >=44px touch targets) */}
      <nav
        className="mobile-bottom-nav"
        aria-label="Mobile Bottom Navigation"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive(location.pathname);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '3px',
                minHeight: '56px',
                padding: '6px 4px',
                textDecoration: 'none',
                fontSize: '11px',
                fontWeight: active ? 800 : 600,
                color: active ? '#0f766e' : '#334155',
                borderTop: active ? '2px solid #0f766e' : '2px solid transparent'
              }}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

