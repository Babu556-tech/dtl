import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe, HelpCircle, Shield, Info, Building2, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { LanguageCode } from '../../types/domain';

interface MorePageProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  t: Record<string, string>;
}

export default function MorePage({ lang, onChangeLang, t }: MorePageProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div style={{ display: 'grid', gap: '16px', maxWidth: '640px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>
        {t.nav_more || 'More'}
      </h1>

      {/* Language Selector */}
      <section className="card-surface" style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Globe size={18} color="#0f766e" aria-hidden="true" />
          <div>
            <strong style={{ display: 'block', fontSize: '15px' }}>Language / ಭಾಷೆ / भाषा</strong>
            <span style={{ fontSize: '12px', color: '#475569' }}>Medicine chemical salts remain exact across languages.</span>
          </div>
        </div>
        <select
          aria-label="Choose app language"
          value={lang}
          onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
          style={{ border: '1px solid #cbd5e1', borderRadius: '10px', padding: '8px 12px', minHeight: '44px', fontWeight: 700 }}
        >
          <option value="en">English</option>
          <option value="kn">ಕನ್ನಡ</option>
          <option value="hi">हिन्दी</option>
        </select>
      </section>

      {/* Help Section */}
      <section className="card-surface" style={{ padding: '16px' }}>
        <button
          type="button"
          onClick={() => setShowHelp(v => !v)}
          style={{ width: '100%', background: 'none', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', padding: '4px 0' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
            <HelpCircle size={18} color="#0f766e" aria-hidden="true" /> {t.help_link || 'Help & How Reservations Work'}
          </span>
          {showHelp ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showHelp && (
          <ul style={{ marginTop: '12px', paddingLeft: '20px', fontSize: '13px', color: '#334155', lineHeight: 1.7, display: 'grid', gap: '6px' }}>
            <li><strong>Freshness labels:</strong> Reservations apply only to stock physically verified within 24 hours.</li>
            <li><strong>Check by phone:</strong> Stock verified 24–48 hours ago (`Aging`) or older (`Stale`) displays a Call button so you can verify before travelling.</li>
            <li><strong>Closing-time rule:</strong> Holds last up to 4 hours or until pharmacy closing time, whichever is sooner. New holds stop 60 minutes before closing.</li>
            <li><strong>Guest recovery:</strong> Save your private <code>/r/id#secret</code> link to re-open or cancel your reservation from any device.</li>
          </ul>
        )}
      </section>

      {/* Navigation Links (Privacy, About Swasthya, For pharmacies) */}
      <div style={{ display: 'grid', gap: '10px' }}>
        <Link to="/privacy" className="card-surface" style={{ padding: '16px', textDecoration: 'none', color: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '15px' }}>
            <Shield size={18} color="#0f766e" aria-hidden="true" /> {t.privacy_notice_link || 'Privacy Notice'}
          </span>
          <ArrowRight size={16} color="#475569" aria-hidden="true" />
        </Link>

        <Link to="/about" className="card-surface" style={{ padding: '16px', textDecoration: 'none', color: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '15px' }}>
            <Info size={18} color="#0f766e" aria-hidden="true" /> {t.more_about || 'About Swasthya'}
          </span>
          <ArrowRight size={16} color="#475569" aria-hidden="true" />
        </Link>

        <Link to="/staff" className="card-surface" style={{ padding: '16px', textDecoration: 'none', color: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '15px' }}>
            <Building2 size={18} color="#0f766e" aria-hidden="true" /> {t.more_for_pharmacies || 'For pharmacies (Staff Portal)'}
          </span>
          <ArrowRight size={16} color="#475569" aria-hidden="true" />
        </Link>

        <Link to="/hospital" className="card-surface" style={{ padding: '16px', textDecoration: 'none', color: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '15px' }}>
            <Building2 size={18} color="#0284c7" aria-hidden="true" /> For hospitals &amp; diagnostics (Hospital Login)
          </span>
          <ArrowRight size={16} color="#475569" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

