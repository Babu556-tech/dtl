const STORAGE_KEY = 'swasthya_recent_searches';
const MAX_RECENT = 5;

export function getRecentSearches(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(x => typeof x === 'string' && x.trim()) : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(term: string): string[] {
  const clean = String(term || '').trim();
  if (!clean) return getRecentSearches();
  const prev = getRecentSearches().filter(x => x.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...prev].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearRecentSearches(): string[] {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  return [];
}

