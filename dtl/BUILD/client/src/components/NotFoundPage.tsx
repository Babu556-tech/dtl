import React from 'react';
import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';

export default function NotFoundPage({ t }: { t: Record<string, string> }) {
  return (
    <section
      className="card-surface"
      style={{ maxWidth: '480px', margin: '48px auto', padding: '32px 24px', textAlign: 'center' }}
    >
      <FileQuestion size={40} color="#0f766e" style={{ margin: '0 auto 12px' }} aria-hidden="true" />
      <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>
        {t.not_found_title || 'Page not found'}
      </h1>
      <p style={{ fontSize: '14px', color: '#475569', marginBottom: '20px' }}>
        {t.not_found_sub || 'The page you requested does not exist.'}
      </p>
      <Link to="/" className="btn-primary">
        {t.back_to_search || 'Back to Search'}
      </Link>
    </section>
  );
}

