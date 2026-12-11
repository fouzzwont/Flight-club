import { getAirportPracticalGuide, AirportPracticalGuide } from '../lib/airportPracticalInfo';
import { KillingTimePlan } from '../types/flightClub';

const OFFLINE_PREFIX = 'flight_club_offline_plan_v1_';
const CACHE_NAME = 'flight-club-offline-plan-v1';

export interface OfflineSavedPlanRecord {
  plan: KillingTimePlan;
  practicalGuide: AirportPracticalGuide;
  cachedPhotoUrls: string[];
  savedAt: string;
}

export async function savePlanOffline(
  plan: KillingTimePlan
): Promise<OfflineSavedPlanRecord> {
  const savedAt = new Date().toISOString();
  const updatedPlan: KillingTimePlan = {
    ...plan,
    savedOfflineAt: savedAt,
  };
  const practicalGuide = getAirportPracticalGuide(plan.airport);

  const photoUrls = Array.from(
    new Set(
      plan.stops.flatMap((s) => s.place.photos.map((p) => p.url)).filter(Boolean)
    )
  );

  const cachedPhotoUrls: string[] = [];
  if (typeof window !== 'undefined' && 'caches' in window && photoUrls.length > 0) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      await Promise.all(
        photoUrls.map(async (url) => {
          try {
            const req = new Request(url, { mode: 'cors' });
            const res = await fetch(req);
            if (res.ok) {
              await cache.put(url, res);
              cachedPhotoUrls.push(url);
            }
          } catch {
            // Try same-origin / opaque fallback if needed
            try {
              await cache.add(url);
              cachedPhotoUrls.push(url);
            } catch {
              // Ignore individual uncacheable external image
            }
          }
        })
      );
    } catch {
      // Cache API unavailable; localStorage copy still works
    }
  }

  const record: OfflineSavedPlanRecord = {
    plan: updatedPlan,
    practicalGuide,
    cachedPhotoUrls,
    savedAt,
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        `${OFFLINE_PREFIX}${plan.boutId}`,
        JSON.stringify(record)
      );
    }
  } catch {
    // Fallback: strip photoDiary base64 if localStorage quota is tight
    try {
      const compactPlan: KillingTimePlan = {
        ...updatedPlan,
        photoDiary: undefined,
      };
      window.localStorage.setItem(
        `${OFFLINE_PREFIX}${plan.boutId}`,
        JSON.stringify({ ...record, plan: compactPlan })
      );
    } catch {
      // Ignore storage quota error
    }
  }

  return record;
}

export function loadOfflinePlan(boutId: string): OfflineSavedPlanRecord | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`${OFFLINE_PREFIX}${boutId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineSavedPlanRecord;
    if (!parsed || !parsed.plan || !Array.isArray(parsed.plan.stops)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isPlanSavedOffline(boutId: string): boolean {
  return loadOfflinePlan(boutId) !== null;
}

export function removeOfflinePlan(boutId: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`${OFFLINE_PREFIX}${boutId}`);
    }
  } catch {
    // Ignore storage removal errors
  }
}
