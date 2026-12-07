import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight, Stethoscope, Building2, AlertCircle, RefreshCw } from 'lucide-react';
import { apiClient } from '../../services/api';
import { SkeletonList } from '../../components/SkeletonCard';

interface ServicesPageProps {
  t: Record<string, string>;
}

const CATEGORY_KEYS: Array<{ value: string; labelKey: string; fallback: string }> = [
  { value: '', labelKey: 'services_all_categories', fallback: 'All' },
  { value: 'Blood Tests', labelKey: 'services_cat_blood', fallback: 'Blood Tests' },
  { value: 'Organ Function', labelKey: 'services_cat_organ', fallback: 'Organ Function' },
  { value: 'Urine', labelKey: 'services_cat_urine', fallback: 'Urine' },
  { value: 'Cardiac', labelKey: 'services_cat_cardiac', fallback: 'Cardiac' },
  { value: 'Imaging', labelKey: 'services_cat_imaging', fallback: 'Imaging' }
];

export default function ServicesPage({ t }: ServicesPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    apiClient
      .listDiagnosticServices({ q: query.trim(), category })
      .then((res) => {
        if (!cancelled) setServices(res.services || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Unable to load diagnostic services.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, category, retryTick]);

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <section className="card-surface" style={{ padding: '20px', display: 'grid', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Stethoscope size={22} color="#0f766e" aria-hidden="true" />
          <div>
            <h1 style={{ fontSize: 'clamp(20px, 3.5vw, 26px)', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
              {t.services_title || 'Diagnostic Services'}
            </h1>
            <p style={{ fontSize: '14px', color: '#475569', marginTop: '4px' }}>
              {t.services_subhead || 'Understand common lab tests & scans, check preparation rules, and see verified facility availability.'}
            </p>
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={17}
            color="#64748b"
            aria-hidden="true"
            style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            id="diagnostic-service-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.services_search_placeholder || 'Search test or scan (e.g., CBC, HbA1c, TSH, ECG, MRI)...'}
            aria-label="Search diagnostic services"
            style={{
              width: '100%',
              minHeight: '46px',
              padding: '10px 14px 10px 42px',
              border: '2px solid #cbd5e1',
              borderRadius: '12px',
              fontSize: '15px',
              background: '#ffffff'
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} role="group" aria-label="Service categories">
          {CATEGORY_KEYS.map((cat) => (
            <button
              key={cat.value || 'all'}
              type="button"
              onClick={() => setCategory(cat.value)}
              className={category === cat.value ? 'btn-primary' : 'btn-secondary'}
              style={{ minHeight: '38px', fontSize: '13px', padding: '6px 12px' }}
            >
              {t[cat.labelKey] || cat.fallback}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div role="alert" className="card-surface" style={{ padding: '16px', background: '#fef2f2', borderColor: '#fecaca', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ color: '#991b1b', fontSize: '14px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={17} aria-hidden="true" /> {error}
          </span>
          <button type="button" onClick={() => setRetryTick((n) => n + 1)} className="btn-secondary">
            <RefreshCw size={14} aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <SkeletonList count={4} />
      ) : services.length === 0 ? (
        <div className="card-surface" style={{ padding: '22px', textAlign: 'center', color: '#475569', display: 'grid', gap: '10px' }}>
          <span>No matching diagnostic services found in the curated 14-service catalogue.</span>
          <div>
            <button type="button" onClick={() => { setQuery(''); setCategory(''); }} className="btn-secondary">
              Reset filters
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '12px' }}>
          {services.map((srv) => (
            <article
              key={srv.id}
              data-testid="diagnostic-service-card"
              className="card-surface"
              style={{ padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}
            >
              <div style={{ display: 'grid', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <h2 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{srv.name}</h2>
                  <span className="pill pill-teal" style={{ flexShrink: 0 }}>{srv.category}</span>
                </div>
                <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.45 }}>
                  {srv.shortDescription}
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid #f1f5f9', gap: '8px' }}>
                <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Building2 size={13} aria-hidden="true" />
                  {srv.verifiedFacilityCount > 0
                    ? `${srv.verifiedFacilityCount} facility listing${srv.verifiedFacilityCount === 1 ? '' : 's'}`
                    : 'Check facility availability'}
                </span>
                <Link
                  to={`/services/${encodeURIComponent(srv.id)}`}
                  data-testid={`view-service-${srv.id}`}
                  className="btn-primary"
                  style={{ minHeight: '38px', padding: '6px 12px', fontSize: '13px' }}
                >
                  <span>{t.services_view_details || 'View Details'}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <p style={{ fontSize: '12px', color: '#475569', textAlign: 'center', padding: '4px 8px' }}>
        {t.services_disclaimer || 'Information provided here is for general understanding. Preparation and clinical requirements may vary. Follow instructions from your healthcare professional or diagnostic facility.'}
      </p>
    </div>
  );
}

