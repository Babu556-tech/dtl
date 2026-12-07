export function formatVerifiedAgo(isoString: string | null): string {
  if (!isoString) return 'Verification time unknown';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Verification time unknown';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.max(0, Math.round(diffMs / 60000));
  if (mins < 2) return 'Verified just now';
  if (mins < 60) return `Verified ${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `Verified ${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  return `Last verified ${hrs} hours ago`;
}

export function formatExactLocalTime(isoString: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatCountdown(isoString: string | null, nowMs: number = Date.now()): string {
  if (!isoString) return '—';
  const target = new Date(isoString).getTime();
  if (Number.isNaN(target)) return '—';
  const diff = target - nowMs;
  if (diff <= 0) return 'Expired';
  const totalMins = Math.floor(diff / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m remaining`;
}

