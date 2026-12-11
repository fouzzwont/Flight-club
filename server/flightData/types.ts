import {
  AeroDataBoxAirportDepartureItem,
  NormalizedFlightStatus,
} from '../../src/lib/flightNormalization.ts';
import { ConnectingFlightInfo } from '../../src/types/flightClub.ts';

export type DataMode = 'live' | 'demo';
export type AeroDataBoxHosting = 'rapidapi' | 'apimarket';

export interface FlightStatusQueryOptions {
  originIata?: string;
  destinationIata?: string;
  connectingFlight?: ConnectingFlightInfo | null;
}

export interface AirportInfoResult {
  iata: string;
  icao?: string;
  name: string;
  city: string;
  country: string;
  countryCode?: string;
  timeZone?: string;
  lat: number;
  lon: number;
  source: 'live' | 'sample' | 'cached';
}

export interface AirportDeparturesResult {
  airportIata: string;
  items: AeroDataBoxAirportDepartureItem[];
  source: 'live' | 'sample' | 'cached';
  checkedAt: string;
}

export class FlightProviderError extends Error {
  code:
    | 'INVALID_FLIGHT_NUMBER'
    | 'FLIGHT_NOT_FOUND'
    | 'AIRPORT_NOT_FOUND'
    | 'QUOTA_EXCEEDED'
    | 'NOT_CONFIGURED'
    | 'AUTH_ERROR'
    | 'UPSTREAM_ERROR';
  status: number;

  constructor(
    code: FlightProviderError['code'],
    message: string,
    status = 500
  ) {
    super(message);
    this.name = 'FlightProviderError';
    this.code = code;
    this.status = status;
  }
}

export interface FlightDataProvider {
  readonly providerName: string;
  getFlightStatus(
    flightNumber: string,
    date: string,
    options?: FlightStatusQueryOptions
  ): Promise<NormalizedFlightStatus>;
  getAirportDepartures(
    airport: string,
    fromTime: string,
    toTime: string
  ): Promise<AirportDeparturesResult>;
  getAirportInfo(code: string): Promise<AirportInfoResult>;
}
