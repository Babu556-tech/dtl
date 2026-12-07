import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, PhoneCall, HelpCircle, Clock } from 'lucide-react';
import type { FreshnessState, StockStatusLabel } from '../types/domain';
import { formatVerifiedAgo } from '../lib/timeFormat';

export function StockStatusPill({ status }: { status: StockStatusLabel | string }) {
  if (status === 'in_stock') {
    return (
      <span className="pill pill-green" data-testid="stock-status-pill">
        <CheckCircle2 size={13} aria-hidden="true" /> In stock
      </span>
    );
  }
  if (status === 'low_stock' || status === 'low') {
    return (
      <span className="pill pill-amber" data-testid="stock-status-pill">
        <AlertTriangle size={13} aria-hidden="true" /> Low stock
      </span>
    );
  }
  if (status === 'out_of_stock') {
    return (
      <span className="pill pill-red" data-testid="stock-status-pill">
        <XCircle size={13} aria-hidden="true" /> Out of stock
      </span>
    );
  }
  if (status === 'check_by_phone') {
    return (
      <span className="pill pill-amber" data-testid="stock-status-pill">
        <PhoneCall size={13} aria-hidden="true" /> Check by phone
      </span>
    );
  }
  return (
    <span className="pill pill-slate" data-testid="stock-status-pill">
      <HelpCircle size={13} aria-hidden="true" /> No information
    </span>
  );
}

export function FreshnessPill({ freshness, lastVerifiedAt }: { freshness: FreshnessState; lastVerifiedAt: string | null }) {
  const timeText = formatVerifiedAgo(lastVerifiedAt);
  if (freshness === 'fresh') {
    return (
      <span className="pill pill-teal" data-testid="freshness-pill">
        <Clock size={12} aria-hidden="true" /> {timeText}
      </span>
    );
  }
  if (freshness === 'aging') {
    return (
      <span className="pill pill-amber" data-testid="freshness-pill">
        <Clock size={12} aria-hidden="true" /> {timeText}
      </span>
    );
  }
  if (freshness === 'stale') {
    return (
      <span className="pill pill-red" data-testid="freshness-pill">
        <AlertTriangle size={12} aria-hidden="true" /> Stale · {timeText}
      </span>
    );
  }
  return (
    <span className="pill pill-slate" data-testid="freshness-pill">
      <HelpCircle size={12} aria-hidden="true" /> Unknown verification
    </span>
  );
}

