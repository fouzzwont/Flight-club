import {
  Airport,
  KillingTimeFilter,
  PlaceCandidate,
  TravelEstimate,
} from '../../types/flightClub';

export interface PlacesSearchParams {
  airport: Airport;
  filters?: KillingTimeFilter[];
  radiusMeters?: number;
}

export interface PlacesProvider {
  readonly id: 'google' | 'mock';
  searchPlaces(params: PlacesSearchParams): Promise<PlaceCandidate[]>;
  getPlaceDetails(placeId: string): Promise<PlaceCandidate | null>;
  getTravelMatrix(params: {
    origins: Array<{ id: string; lat: number; lon: number }>;
    destinations: Array<{ id: string; lat: number; lon: number }>;
    mode?: 'DRIVE' | 'TRANSIT';
  }): Promise<TravelEstimate[]>;
  getPhotoUrl(photoRef: string, maxWidthPx?: number): string;
}
