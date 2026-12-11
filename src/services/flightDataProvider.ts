import { AppError } from '../lib/errors';
import { NormalizedFlightStatus } from '../lib/flightNormalization';
import {
  AlternateFlight,
  Bout,
  ConnectingFlightInfo,
  FlightDataRuntimeConfig,
  FlightDataSource,
  HotelOption,
} from '../types/flightClub';
import { FlightDataProvider } from './providers/flightDataProvider';
import { createSampleBouts, MockFlightDataProvider } from './providers/mockProvider';

export type { FlightDataProvider, FlightStatusUpdate } from './providers/flightDataProvider';
export { LiveAviationProviderStub } from './providers/liveProviderStub';
export { MockFlightDataProvider, createSampleBouts };

export const mockFlightDataProvider: FlightDataProvider = new MockFlightDataProvider();
export const flightDataProvider: FlightDataProvider = mockFlightDataProvider;

export async function fetchRuntimeFlightConfig(): Promise<FlightDataRuntimeConfig> {
  const res = await fetch('/api/flight-data/config');
  if (!res.ok) {
    throw new AppError('Could not load data source settings.', 'CONFIG_FETCH_ERROR');
  }
  return (await res.json()) as FlightDataRuntimeConfig;
}

export async function fetchLiveFlightStatus(params: {
  flightNumber: string;
  date: string;
  originIata?: string;
  destinationIata?: string;
  connectingFlight?: ConnectingFlightInfo | null;
  isSample?: boolean;
}): Promise<{
  status: NormalizedFlightStatus;
  quotaExceeded?: boolean;
}> {
  const res = await fetch('/api/flight-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AppError(
      data?.error || 'Could not check live flight status right now.',
      data?.code || 'FLIGHT_STATUS_ERROR'
    );
  }
  return {
    status: data.status as NormalizedFlightStatus,
    quotaExceeded: Boolean(data?.status?.meta?.quotaPaused),
  };
}

export async function fetchLiveAlternateFlights(bout: Bout): Promise<{
  options: AlternateFlight[];
  source: FlightDataSource;
  checkedAt: string;
  searchedAirports: string[];
  notice?: string;
}> {
  if (bout.isSample) {
    const options = await mockFlightDataProvider.getAlternateFlights(bout);
    return {
      options,
      source: 'sample',
      checkedAt: new Date().toISOString(),
      searchedAirports: [bout.origin.iata],
    };
  }

  try {
    const res = await fetch('/api/alternate-flights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originIata: bout.origin.iata,
        destinationIata: bout.destination.iata,
        date: bout.date,
        afterIso: bout.flightDataMeta?.estimatedDepartureLocal || undefined,
        originalAirlineCode: bout.airlineCode,
        originalFlightNumber: bout.flightNumber,
        includeNearbyAirports: true,
        isSample: Boolean(bout.isSample),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AppError(
        data?.error || 'Could not load alternate flights right now.',
        data?.code || 'ALTERNATE_FLIGHTS_ERROR'
      );
    }
    return {
      options: (data.options || []) as AlternateFlight[],
      source: (data.source || 'live') as FlightDataSource,
      checkedAt: String(data.checkedAt || new Date().toISOString()),
      searchedAirports: Array.isArray(data.searchedAirports)
        ? data.searchedAirports
        : [bout.origin.iata],
      notice: typeof data.notice === 'string' ? data.notice : undefined,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Could not load alternate flights right now.', 'ALTERNATE_FLIGHTS_ERROR');
  }
}

export async function fetchLiveNearbyHotels(bout: Bout): Promise<{
  hotels: HotelOption[];
  source: FlightDataSource;
  checkedAt: string;
}> {
  if (bout.isSample) {
    const hotels = await mockFlightDataProvider.getNearbyHotels(bout);
    return {
      hotels,
      source: 'sample',
      checkedAt: new Date().toISOString(),
    };
  }

  const res = await fetch('/api/hotels/nearby', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      airport: bout.origin,
      isSample: Boolean(bout.isSample),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AppError(
      data?.error || 'Could not load nearby places to stay right now.',
      'HOTELS_ERROR'
    );
  }
  return {
    hotels: (data.hotels || []) as HotelOption[],
    source: (data.source || 'live') as FlightDataSource,
    checkedAt: String(data.checkedAt || new Date().toISOString()),
  };
}
