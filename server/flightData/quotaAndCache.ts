interface CacheEntry<T> {
  value: T;
  storedAtMs: number;
  expiresAtMs: number;
}

export interface UsageSnapshot {
  dayKey: string;
  monthKey: string;
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
  quotaWarning: boolean;
  quotaPaused: boolean;
  pausedUntilMs: number;
}

const MAX_CACHE_ITEMS = 300;
const responseCache = new Map<string, CacheEntry<unknown>>();
const staleBackupStore = new Map<string, { value: unknown; savedAtIso: string }>();

const ipWindowRequests = new Map<string, { count: number; windowStartMs: number }>();

let currentDayKey = new Date().toISOString().slice(0, 10);
let currentMonthKey = new Date().toISOString().slice(0, 7);
let dailyUsed = 0;
let monthlyUsed = 0;
let pausedUntilMs = 0;

function rollWindowsIfNeeded(): void {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const month = now.toISOString().slice(0, 7);
  if (day !== currentDayKey) {
    currentDayKey = day;
    dailyUsed = 0;
    if (pausedUntilMs < Date.now() + 3600_000) {
      pausedUntilMs = 0;
    }
  }
  if (month !== currentMonthKey) {
    currentMonthKey = month;
    monthlyUsed = 0;
    pausedUntilMs = 0;
  }
}

export function getFreshCached<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAtMs) {
    responseCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function getLastKnown<T>(
  key: string
): { value: T; savedAtIso: string } | null {
  const entry = staleBackupStore.get(key);
  if (!entry) return null;
  return {
    value: entry.value as T,
    savedAtIso: entry.savedAtIso,
  };
}

export function setCachedResult<T>(
  key: string,
  value: T,
  ttlMs: number
): void {
  const now = Date.now();
  if (responseCache.size >= MAX_CACHE_ITEMS) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  if (staleBackupStore.size >= MAX_CACHE_ITEMS) {
    const oldestStale = staleBackupStore.keys().next().value;
    if (oldestStale) staleBackupStore.delete(oldestStale);
  }

  responseCache.set(key, {
    value,
    storedAtMs: now,
    expiresAtMs: now + ttlMs,
  });
  staleBackupStore.set(key, {
    value,
    savedAtIso: new Date(now).toISOString(),
  });
}

export function canSpendLiveCall(
  dailyLimit: number,
  monthlyLimit: number
): { allowed: boolean; reason?: string } {
  rollWindowsIfNeeded();
  if (pausedUntilMs > Date.now()) {
    return {
      allowed: false,
      reason: 'Live updates are temporarily paused due to API rate limits.',
    };
  }
  if (dailyUsed >= dailyLimit) {
    return {
      allowed: false,
      reason: 'Daily flight data limit reached.',
    };
  }
  if (monthlyUsed >= monthlyLimit) {
    return {
      allowed: false,
      reason: 'Monthly flight data limit reached.',
    };
  }
  return { allowed: true };
}

export function recordLiveApiCall(units = 1): void {
  rollWindowsIfNeeded();
  dailyUsed += units;
  monthlyUsed += units;
}

export function markUpstreamQuotaPause(pauseMinutes = 15): void {
  pausedUntilMs = Date.now() + pauseMinutes * 60 * 1000;
}

export function clearQuotaPauseForTests(): void {
  pausedUntilMs = 0;
}

export function getUsageSnapshot(
  dailyLimit: number,
  monthlyLimit: number
): UsageSnapshot {
  rollWindowsIfNeeded();
  const quotaWarning =
    dailyUsed >= Math.floor(dailyLimit * 0.85) ||
    monthlyUsed >= Math.floor(monthlyLimit * 0.85);
  const quotaPaused =
    pausedUntilMs > Date.now() ||
    dailyUsed >= dailyLimit ||
    monthlyUsed >= monthlyLimit;

  return {
    dayKey: currentDayKey,
    monthKey: currentMonthKey,
    dailyUsed,
    dailyLimit,
    monthlyUsed,
    monthlyLimit,
    quotaWarning,
    quotaPaused,
    pausedUntilMs,
  };
}

export function checkClientRateLimit(
  clientKey: string,
  maxPerMinute = 30
): boolean {
  const now = Date.now();
  const entry = ipWindowRequests.get(clientKey);
  if (!entry || now - entry.windowStartMs > 60_000) {
    ipWindowRequests.set(clientKey, { count: 1, windowStartMs: now });
    return true;
  }
  if (entry.count >= maxPerMinute) {
    return false;
  }
  entry.count += 1;
  return true;
}
