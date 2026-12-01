import React, { useState } from 'react';
import {
  Search, Pill, Building2, MapPin, Clock,
  HeartPulse, ArrowRight, CheckCircle2, Phone, User
} from 'lucide-react';

export default function LandingPageView({
  onSearch,
  onSearchSubmit,
  onNavigatePatient,
  onNavigateFacility,
  onOpenPharmacy,
  t = {}
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const submitSearch = (query, category = 'medicines') => {
    const fn = onSearchSubmit || onSearch;
    if (typeof fn === 'function') {
      fn(query, category);
    }
  };

  const handleSearch = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    submitSearch(searchQuery, 'medicines');
  };

  const handleNavigatePatient = () => {
    if (typeof onNavigatePatient === 'function') {
      onNavigatePatient();
    } else {
      submitSearch('', 'medicines');
    }
  };

  const handleNavigateFacility = () => {
    if (typeof onNavigateFacility === 'function') {
      onNavigateFacility();
    } else if (typeof onOpenPharmacy === 'function') {
      onOpenPharmacy();
    }
  };

  const popularMeds = ['Dolo 650', 'Paracetamol', 'Metformin', 'Amoxicillin', 'Cetirizine'];

  return (
    <div style={{ background: '#fafaf9', minHeight: '100vh', color: '#0f172a', fontFamily: "'Public Sans', -apple-system, sans-serif" }}>
      {/* Top Simple Green Stripe */}
      <div style={{
        background: '#064e3b',
        color: '#d1fae5',
        padding: '8px 20px',
        fontSize: '12px',
        fontWeight: 600,
        borderBottom: '1px solid #043a2c'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              background: '#047857',
              color: '#ffffff',
              padding: '2px 8px',
              borderRadius: '4px',
              fontSize: '10px',
              fontWeight: 800,
              textTransform: 'uppercase'
            }}>
              {t.app_title || 'Swasthya'}
            </span>
            <span>{t.tagline || 'Find Medicines in Nearby Pharmacy Stores'}</span>
          </div>
          <div style={{ fontSize: '11px', color: '#a7f3d0' }}>
            <span>{t.fresh_badge || 'Updated This Week'}</span>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <section style={{
        background: 'linear-gradient(180deg, #ecfdf5 0%, #fafaf9 100%)',
        padding: '48px 20px 36px',
        borderBottom: '1px solid #e2e8f0',
        textAlign: 'center'
      }}>
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          {/* Subtitle Pill */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: '#ffffff',
            border: '1px solid #a7f3d0',
            padding: '6px 16px',
            borderRadius: '9999px',
            color: '#065f46',
            fontSize: '13px',
            fontWeight: 700,
            marginBottom: '16px',
            boxShadow: '0 2px 6px rgba(5, 150, 105, 0.08)'
          }}>
            <HeartPulse size={16} color="#059669" />
            <span>{t.hero_title || 'Check Medicine Stock Before You Travel'}</span>
          </div>

          <h1 style={{
            fontSize: 'clamp(28px, 4vw, 42px)',
            fontWeight: 800,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            color: '#064e3b',
            marginBottom: '12px'
          }}>
            {t.hero_title || 'Check Medicine Stock Before You Travel'}
          </h1>

          <p style={{
            fontSize: 'clamp(14px, 2vw, 17px)',
            color: '#334155',
            maxWidth: '680px',
            margin: '0 auto 28px',
            lineHeight: 1.5
          }}>
            {t.hero_sub || 'Local pharmacy shops update their stock once a week. Search your medicine to see which nearby shop has it.'}
          </p>

          {/* Quick Search Bar */}
          <form onSubmit={handleSearch} style={{
            maxWidth: '640px',
            margin: '0 auto 20px',
            display: 'flex',
            gap: '8px',
            background: '#ffffff',
            padding: '6px',
            borderRadius: '16px',
            border: '2px solid #059669',
            boxShadow: '0 8px 20px rgba(5, 150, 105, 0.12)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', paddingLeft: '12px', color: '#059669' }}>
              <Search size={20} />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.search_placeholder || 'Type medicine name (e.g., Dolo, Paracetamol, Metformin)...'}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                fontSize: '15px',
                padding: '10px 8px',
                fontWeight: 600,
                color: '#0f172a'
              }}
            />
            <button
              type="submit"
              style={{
                background: '#059669',
                color: '#ffffff',
                border: 'none',
                borderRadius: '12px',
                padding: '12px 24px',
                fontSize: '14px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>{t.search_btn || 'Search'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Popular searches */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '13px', color: '#64748b' }}>
            <span style={{ fontWeight: 700 }}>{t.popular_searches || 'Popular:'}</span>
            {popularMeds.map(med => (
              <button
                key={med}
                type="button"
                onClick={() => submitSearch(med, 'medicines')}
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '20px',
                  padding: '4px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#064e3b',
                  cursor: 'pointer'
                }}
              >
                {med}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2 Clear Action Cards: Patient or Pharmacy Shop */}
      <section style={{ maxWidth: '960px', margin: '36px auto', padding: '0 20px' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '24px'
        }}>
          {/* Card 1: Citizen / Patient */}
          <div
            onClick={handleNavigatePatient}
            role="button"
            tabIndex={0}
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              padding: '28px',
              border: '2px solid #059669',
              boxShadow: '0 4px 16px rgba(5, 150, 105, 0.08)',
              cursor: 'pointer',
              transition: 'transform 0.2s ease'
            }}
          >
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: '#ecfdf5',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px'
            }}>
              <Pill size={24} />
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#064e3b', marginBottom: '8px' }}>
              {t.nav_medicines || 'Find Medicines'}
            </h3>
            <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.5, marginBottom: '20px' }}>
              Search for your tablets or syrups across nearby medical shops. Check stock, distance, and book for 4 hours.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#059669', fontWeight: 800, fontSize: '14px' }}>
              <span>{t.search_btn || 'Search Medicines'}</span>
              <ArrowRight size={16} />
            </div>
          </div>

          {/* Card 2: Pharmacy Store Owner */}
          <div
            onClick={handleNavigateFacility}
            role="button"
            tabIndex={0}
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              padding: '28px',
              border: '2px solid #1e40af',
              boxShadow: '0 4px 16px rgba(30, 64, 175, 0.08)',
              cursor: 'pointer',
              transition: 'transform 0.2s ease'
            }}
          >
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: '#eff6ff',
              color: '#1e40af',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px'
            }}>
              <Building2 size={24} />
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#1e40af', marginBottom: '8px' }}>
              {t.pharmacy_portal_title || 'Pharmacy Owner Weekly Update'}
            </h3>
            <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.5, marginBottom: '20px' }}>
              Chemist shop owners update their available stock once a week. Enter what you have in stock and check pickup codes.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1e40af', fontWeight: 800, fontSize: '14px' }}>
              <span>{t.nav_pharmacy || 'Open Pharmacy Portal'}</span>
              <ArrowRight size={16} />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Simple Pharmacy Shop Types (Determining Only 4) */}
      <section style={{ maxWidth: '960px', margin: '0 auto 48px', padding: '0 20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', textAlign: 'center', marginBottom: '20px' }}>
          4 Medical Shop Categories in Your Area
        </h3>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px'
        }}>
          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
            <div style={{ fontSize: '24px', marginBottom: '6px' }}>🏪</div>
            <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>{t.type_chemist}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Local chemist shops</div>
          </div>

          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
            <div style={{ fontSize: '24px', marginBottom: '6px' }}>💊</div>
            <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>{t.type_jan_aushadhi}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Affordable generic drugs</div>
          </div>

          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
            <div style={{ fontSize: '24px', marginBottom: '6px' }}>🏥</div>
            <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>{t.type_phc}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Govt primary health centres</div>
          </div>

          <div style={{ background: '#ffffff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
            <div style={{ fontSize: '24px', marginBottom: '6px' }}>⏰</div>
            <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>{t.type_247}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Night and day medicals</div>
          </div>
        </div>
      </section>
    </div>
  );
}
