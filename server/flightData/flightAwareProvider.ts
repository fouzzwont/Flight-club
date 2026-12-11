import { NormalizedFlightStatus } from '../../src/lib/flightNormalization.ts';
import {
  AirportDeparturesResult,
  AirportInfoResult,
  FlightDataProvider,
  FlightProviderError,
  FlightStatusQueryOptions,
} from './types.ts';

/**
 * TODO: Implement FlightAware AeroAPI provider when switching from AeroDataBox.
 * Expected server env vars:
 * - FLIGHTAWARE_API_KEY
 * - FLIGHTAWARE_BASE_URL (default: https://aeroapi.flightaware.com/aeroapi)
 * Implement endpoint mappings:
 * - getFlightStatus -> GET /flights/{ident}?start=...&end=...
 * - getAirportDepartures -> GET /airports/{id}/flights/scheduled_departures
 * - getAirportInfo -> GET /airports/{id}
 */
export class FlightAwareProvider implements FlightDataProvider {
  readonly providerName = 'FlightAware AeroAPI (Stub - Not Implemented)';

  async getFlightStatus(
    _flightNumber: string,
    _date: string,
    _options?: FlightStatusQueryOptions
  ): Promise<NormalizedFlightStatus> {
    throw new FlightProviderError(
      'NOT_CONFIGURED',
      'TODO: FlightAwareProvider.getFlightStatus is not implemented yet. Use AeroDataBox or demo mode.',
      501
    );
  }

  async getAirportDepartures(
    _airport: string,
    _fromTime: string,
    _toTime: string
  ): Promise<AirportDeparturesResult> {
    throw new FlightProviderError(
      'NOT_CONFIGURED',
      'TODO: FlightAwareProvider.getAirportDepartures is not implemented yet.',
      501
    );
  }

  async getAirportInfo(_code: string): Promise<AirportInfoResult> {
    throw new FlightProviderError(
      'NOT_CONFIGURED',
      'TODO: FlightAwareProvider.getAirportInfo is not implemented yet.',
      501
    );
  }
}
