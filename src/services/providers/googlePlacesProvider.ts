import {
  PlaceCandidate,
  TravelEstimate,
} from '../../types/flightClub';
import { MockPlacesProvider } from './mockPlacesProvider';
import { PlacesProvider, PlacesSearchParams } from './placesProvider';

function notifyQuotaIfNeeded(status: number, bodyTextOrError: string) {
  if (
    status === 429 ||
    /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|QuotaExceeded/i.test(bodyTextOrError)
  ) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }
}

export class GooglePlacesProvider implements PlacesProvider {
  readonly id = 'google' as const;
  private fallback = new MockPlacesProvider();

  async searchPlaces({
    airport,
    filters,
    radiusMeters = 22000,
  }: PlacesSearchParams): Promise<PlaceCandidate[]> {
    const res = await fetch('/api/places/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ airport, filters, radiusMeters }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      notifyQuotaIfNeeded(
        res.status,
        `${data?.error || ''} ${data?.quotaExceeded ? 'RESOURCE_EXHAUSTED' : ''}`
      );
      throw new Error(data?.error || `Places search failed (${res.status}).`);
    }

    const places = Array.isArray(data?.places) ? (data.places as PlaceCandidate[]) : [];
    if (places.length === 0) {
      throw new Error('No nearby places returned from Places API.');
    }
    return places;
  }

  async getPlaceDetails(placeId: string): Promise<PlaceCandidate | null> {
    const res = await fetch(`/api/places/details/${encodeURIComponent(placeId)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      notifyQuotaIfNeeded(res.status, data?.error || '');
      return null;
    }
    return (data?.place as PlaceCandidate) ?? null;
  }

  async getTravelMatrix(params: {
    origins: Array<{ id: string; lat: number; lon: number }>;
    destinations: Array<{ id: string; lat: number; lon: number }>;
    mode?: 'DRIVE' | 'TRANSIT';
  }): Promise<TravelEstimate[]> {
    try {
      const res = await fetch('/api/routes/matrix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notifyQuotaIfNeeded(res.status, data?.error || '');
        return this.fallback.getTravelMatrix(params);
      }
      const estimates = Array.isArray(data?.estimates)
        ? (data.estimates as TravelEstimate[])
        : [];
      if (estimates.length === 0) {
        return this.fallback.getTravelMatrix(params);
      }
      return estimates;
    } catch {
      return this.fallback.getTravelMatrix(params);
    }
  }

  getPhotoUrl(photoRef: string, maxWidthPx = 800): string {
    if (photoRef.startsWith('/api/places/photo') || photoRef.startsWith('/src/')) {
      return photoRef;
    }
    return `/api/places/photo?name=${encodeURIComponent(photoRef)}&maxWidthPx=${maxWidthPx}`;
  }
}
