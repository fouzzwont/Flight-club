import { AppError } from '../../lib/errors';
import { FlightDataProvider, FlightStatusUpdate } from './flightDataProvider';
import { AlternateFlight, HotelOption } from '../../types/flightClub';

/**
 * Future integration stub for live aviation APIs (FlightAware AeroAPI, Cirium, Amadeus GDS).
 */
export class LiveAviationProviderStub implements FlightDataProvider {
  providerName = 'Live Aviation API (Not Connected)';

  async getFlightStatus(): Promise<FlightStatusUpdate> {
    throw new AppError(
      'Live aviation provider is not configured.',
      'PROVIDER_UNCONFIGURED'
    );
  }

  async getAlternateFlights(): Promise<AlternateFlight[]> {
    throw new AppError(
      'Live rebooking inventory provider is not configured.',
      'PROVIDER_UNCONFIGURED'
    );
  }

  async getNearbyHotels(): Promise<HotelOption[]> {
    throw new AppError(
      'Live airport hotel provider is not configured.',
      'PROVIDER_UNCONFIGURED'
    );
  }
}
