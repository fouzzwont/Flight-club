import { PlaceCandidate, TravelEstimate } from '../types/flightClub';

const CACHE_KEY_PREFIX = 'flight_club_places_cache_v1_';
const TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedAirportPlaces {
  airportIata: string;
  cachedAt: number;
  source: 'google' | 'mock';
  places: PlaceCandidate[];
  travelFromAirport: Record<string, TravelEstimate>;
}

/**
 * Caches non-token place search results per airport in localStorage for 24 hours
 * to minimize API calls and cost.
 */
export const placesCache = {
  get(airportIata: string): CachedAirportPlaces | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = window.localStorage.getItem(
        `${CACHE_KEY_PREFIX}${airportIata.toUpperCase()}`
      );
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CachedAirportPlaces;
      if (!parsed || typeof parsed.cachedAt !== 'number') return null;
      if (Date.now() - parsed.cachedAt > TTL_MS) {
        window.localStorage.removeItem(
          `${CACHE_KEY_PREFIX}${airportIata.toUpperCase()}`
        );
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  set(
    airportIata: string,
    payload: {
      source: 'google' | 'mock';
      places: PlaceCandidate[];
      travelFromAirport: Record<string, TravelEstimate>;
    }
  ): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      // GMP ToS 3.2.3(b): never persist Google Place Photo resource name tokens in storage.
      const sanitizedPlaces =
        payload.source === 'google'
          ? payload.places.map((p) => ({
              ...p,
              photos: [],
            }))
          : payload.places;

      const entry: CachedAirportPlaces = {
        airportIata: airportIata.toUpperCase(),
        cachedAt: Date.now(),
        source: payload.source,
        places: sanitizedPlaces,
        travelFromAirport: payload.travelFromAirport,
      };
      window.localStorage.setItem(
        `${CACHE_KEY_PREFIX}${airportIata.toUpperCase()}`,
        JSON.stringify(entry)
      );
    } catch {
      // Ignore storage quota issues
    }
  },

  clearAll(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(CACHE_KEY_PREFIX)) {
          keysToDelete.push(k);
        }
      }
      for (const k of keysToDelete) {
        window.localStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
  },
};
