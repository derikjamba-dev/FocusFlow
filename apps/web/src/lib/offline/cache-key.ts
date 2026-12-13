const QUERY_CACHE_KEY = 'focusflow-query-cache:v2';

/** One persisted React Query cache per account, so accounts never see each other's data. */
export function queryCacheKey(userId?: string | null): string {
  return `${QUERY_CACHE_KEY}:${userId ?? 'anonymous'}`;
}

/** Removes a persisted cache. Safe to call on the server or in private mode. */
export function removeQueryCache(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(queryCacheKey(userId));
  } catch {
    // Storage may be unavailable; auth still works without persisted caches.
  }
}
