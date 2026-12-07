import React from 'react';

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ display: 'grid', gap: '12px' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-surface" style={{ padding: '16px', display: 'grid', gap: '10px' }}>
          <div className="skeleton-block" style={{ height: '18px', width: '58%' }} />
          <div className="skeleton-block" style={{ height: '14px', width: '82%' }} />
          <div style={{ display: 'flex', gap: '8px' }}>
            <div className="skeleton-block" style={{ height: '26px', width: '96px' }} />
            <div className="skeleton-block" style={{ height: '26px', width: '124px' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

