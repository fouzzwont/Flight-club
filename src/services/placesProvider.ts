import { placesCache } from './placesCache';
import {
  Airport,
  KillingTimeFilter,
  PlaceCandidate,
  TravelEstimate,
} from '../types/flightClub';
import { GooglePlacesProvider } from './providers/googlePlacesProvider';
import { MockPlacesProvider } from './providers/mockPlacesProvider';
import { PlacesProvider } from './providers/placesProvider';

export type { PlacesProvider, PlacesSearchParams } from './providers/placesProvider';

const mockProvider = new MockPlacesProvider();
const googleProvider = new GooglePlacesProvider();

let cachedHealth: { hasKey: boolean; hasMapsKey: boolean; checkedAt: number } | null =
  null;

export async function getServerCapabilities(): Promise<{
  hasKey: boolean;
  hasMapsKey: boolean;
}> {
  if (cachedHealth && Date.now() - cachedHealth.checkedAt < 60_000) {
    return { hasKey: cachedHealth.hasKey, hasMapsKey: cachedHealth.hasMapsKey };
  }
  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const data = await res.json();
      cachedHealth = {
        hasKey: Boolean(data?.hasKey),
        hasMapsKey: Boolean(data?.hasMapsKey),
        checkedAt: Date.now(),
      };
      return { hasKey: cachedHealth.hasKey, hasMapsKey: cachedHealth.hasMapsKey };
    }
  } catch {
    // ignore offline
  }
  return { hasKey: false, hasMapsKey: false };
}

const sessionMemoryCache: Record<
  string,
  { places: PlaceCandidate[]; travelMatrix: TravelEstimate[]; source: 'google' | 'mock' }
> = {};

/**
 * Loads nearby places and airport-to-place travel times with 24h localStorage caching.
 * Uses Google Places + Routes when configured on the server; seamlessly falls back to
 * MockPlacesProvider when keys are absent, offline, or quota-exhausted.
 */
export async function loadPlacesForAirport(params: {
  airport: Airport;
  filters?: KillingTimeFilter[];
  forceRefresh?: boolean;
}): Promise<{
  places: PlaceCandidate[];
  travelMatrix: TravelEstimate[];
  source: 'google' | 'mock';
  fromCache: boolean;
}> {
  const { airport, filters = [], forceRefresh = false } = params;
  const iata = airport.iata.toUpperCase();

  if (!forceRefresh) {
    const mem = sessionMemoryCache[iata];
    if (mem && mem.places.length > 0) {
      return {
        ...mem,
        fromCache: true,
      };
    }

    const cached = placesCache.get(iata);
    if (cached && cached.places.length > 0) {
      return {
        places: cached.places,
        travelMatrix: Object.values(cached.travelFromAirport),
        source: cached.source,
        fromCache: true,
      };
    }
  }

  const caps = await getServerCapabilities();
  const activeProvider: PlacesProvider = caps.hasMapsKey
    ? googleProvider
    : mockProvider;

  let places: PlaceCandidate[] = [];
  let source: 'google' | 'mock' = activeProvider.id;

  try {
    places = await activeProvider.searchPlaces({ airport, filters });
  } catch {
    source = 'mock';
    places = await mockProvider.searchPlaces({ airport, filters });
  }

  const airportNode = { id: airport.iata, lat: airport.lat, lon: airport.lon };
  const placeNodes = places.slice(0, 10).map((p) => ({
    id: p.id,
    lat: p.lat,
    lon: p.lon,
  }));

  const travelProvider = source === 'google' ? googleProvider : mockProvider;
  const matrix = await travelProvider.getTravelMatrix({
    origins: [airportNode],
    destinations: placeNodes,
    mode: 'TRANSIT',
  });

  // Also compute stop-to-airport return leg and stop-to-stop distances cleanly
  const returnMatrix = await travelProvider.getTravelMatrix({
    origins: placeNodes,
    destinations: [airportNode],
    mode: 'TRANSIT',
  });

  const combined = [...matrix, ...returnMatrix];
  const lookup: Record<string, TravelEstimate> = {};
  for (const est of combined) {
    lookup[`${est.originId}->${est.destinationId}`] = est;
  }

  // Note: When caching Google places, never persist photo resource tokens long-term;
  // our server proxy URLs /api/places/photo?name=... will cleanly fall back if expired,
  // and place metadata is cached up to 24h per airport as requested.
  placesCache.set(iata, {
    source,
    places,
    travelFromAirport: lookup,
  });

  sessionMemoryCache[iata] = {
    places,
    travelMatrix: combined,
    source,
  };

  return {
    places,
    travelMatrix: combined,
    source,
    fromCache: false,
  };
}
