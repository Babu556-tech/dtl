import React from 'react';
import { Link } from 'react-router-dom';

export default function AboutPage() {
  return (
    <section aria-label="About Swasthya" className="card-surface" style={{ maxWidth: '720px', margin: '0 auto', padding: '24px', display: 'grid', gap: '12px' }}>
      <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>About Swasthya</h1>
      <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7 }}>
        Swasthya is a medicine availability coordination platform that helps patients check pharmacy-reported stock, compare verification freshness and pack prices, discover equivalent generics with identical active compositions, and reserve medicines before visiting a counter.
      </p>
      <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7 }}>
        Swasthya is not an online pharmacy, medicine delivery service, diagnostic booking platform, or substitute for a valid prescription and pharmacist consultation.
      </p>
      <div>
        <Link to="/" className="btn-primary">Back to Search</Link>
      </div>
    </section>
  );
}

