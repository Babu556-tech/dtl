import React from 'react';
import { Link } from 'react-router-dom';

export default function PrivacyPage() {
  return (
    <section aria-label="Privacy Notice" className="card-surface" style={{ maxWidth: '720px', margin: '0 auto', padding: '24px', display: 'grid', gap: '12px' }}>
      <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>Swasthya Privacy Notice</h1>

      <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7 }}>
        <strong>What we collect:</strong> Patients can search medicine availability and place 4-hour reservations without creating an account, sharing a diagnosis/medical history, or entering a mandatory phone number. We store only an optional pickup name, reservation code, SHA-256 hashed access secret, and anonymized medicine search terms.
      </p>

      <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7 }}>
        <strong>Why we collect it:</strong> Reservation locks prevent counter stock double-selling while you travel to the pharmacy; anonymized search counts help identify unmet local medicine demand.
      </p>

      <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7 }}>
        <strong>Retention &amp; deletion:</strong> Under configurable data minimization policies, automated retention sweeps anonymize search logs and terminal reservation records after 90 days. Optional local browser history can be cleared anytime on the Search or Reservations tabs.
      </p>

      <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7 }}>
        <strong>Data protection contact:</strong> <code>privacy@swasthya.local</code> (prototype platform contact; formal institutional Data Protection Officer review is required before production deployment under the Indian DPDP Act, 2023).
      </p>

      <div>
        <Link to="/" className="btn-primary">Back to Search</Link>
      </div>
    </section>
  );
}

