import type {
  BookingConfirmation,
  BookingConfirmRequest,
  BookingDataMode,
  BookingFlightOffer,
  BookingOrderRecord,
  BookingProviderInfo,
  BookingSearchQuery,
  BookingSearchResult,
  GetOfferResult,
  SeatMapOption,
} from '../../src/types/booking.ts';
import {
  BookingProviderError,
  DuffelBookingProvider,
} from './duffelBookingProvider.ts';
import {
  createMockBookingConfirmation,
  generateMockBookingOffers,
  getMockBookingOffer,
  getMockOrderRecord,
} from './mockBookingProvider.ts';

export interface FlightBookingProvider {
  readonly mode: 'mock' | 'duffel' | 'amadeus';
  readonly displayName: string;
  supportsRouteRegion(
    originCountry: string,
    destinationCountry: string
  ): { supported: boolean; note: string };
  searchFlights(query: BookingSearchQuery): Promise<BookingSearchResult>;
  getOffer(
    offerId: string,
    context?: {
      expectedTotalAmount?: number;
      fallbackOffer?: BookingFlightOffer;
      simulateScenario?: 'normal' | 'expired' | 'price_changed' | 'failed';
    }
  ): Promise<GetOfferResult>;
  createOrder(req: BookingConfirmRequest): Promise<BookingConfirmation>;
  getOrder(orderId: string): Promise<BookingOrderRecord | null>;
  getSeatMaps?(offerId: string): Promise<SeatMapOption[]>;
}

/** Alias kept for backwards compatibility with earlier imports. */
export type FlightBookingSearchProvider = FlightBookingProvider;

export function getBookingDataMode(): BookingDataMode {
  const explicit = (process.env.BOOKING_DATA_MODE || '').trim().toLowerCase();
  if (explicit === 'mock' || explicit === 'test' || explicit === 'live') {
    return explicit;
  }
  const legacy = (process.env.DATA_MODE || '').trim().toLowerCase();
  if (legacy === 'mock' || legacy === 'demo') return 'mock';
  if (legacy === 'test') return 'test';

  const duffelToken = process.env.DUFFEL_ACCESS_TOKEN?.trim() || '';
  if (duffelToken.startsWith('duffel_test_')) return 'test';
  if (duffelToken.startsWith('duffel_live_') && legacy === 'live') return 'live';
  return 'mock';
}

export function getBookingProviderInfo(): BookingProviderInfo {
  const bookingDataMode = getBookingDataMode();
  const duffelToken = process.env.DUFFEL_ACCESS_TOKEN?.trim() || '';
  const duffelConfigured = Boolean(duffelToken);
  const amadeusConfigured = Boolean(
    process.env.AMADEUS_CLIENT_ID?.trim() &&
      process.env.AMADEUS_CLIENT_SECRET?.trim()
  );

  const activeMode: 'mock' | 'duffel' | 'amadeus' =
    bookingDataMode !== 'mock' && duffelConfigured ? 'duffel' : 'mock';

  const providerLabel =
    activeMode === 'duffel'
      ? bookingDataMode === 'live'
        ? 'Duffel live flights'
        : 'Duffel sandbox (test mode)'
      : bookingDataMode === 'test'
        ? 'Flight Club sample catalog (test mode)'
        : 'Sample availability (mock mode)';

  return {
    activeMode,
    bookingDataMode,
    isTestMode: bookingDataMode === 'test',
    providerLabel,
    duffelConfigured,
    amadeusConfigured,
    indiaAndUpiGuidance:
      'Neither Duffel nor Amadeus processes UPI directly. For India domestic (IndiGo/Air India), pair Amadeus or an India consolidator (Tripjack/Mystifly) with Razorpay or Cashfree for UPI checkout, then issue the order on your server.',
  };
}

export class MockFlightBookingProvider implements FlightBookingProvider {
  readonly mode = 'mock' as const;
  readonly displayName = 'Flight Club Sample Search';

  supportsRouteRegion() {
    return {
      supported: true,
      note: 'Sample availability works for all airports and test bookings without charging a card.',
    };
  }

  async searchFlights(query: BookingSearchQuery): Promise<BookingSearchResult> {
    return {
      query,
      offers: generateMockBookingOffers(query),
      providerInfo: getBookingProviderInfo(),
      searchedAt: new Date().toISOString(),
    };
  }

  async getOffer(
    offerId: string,
    context?: {
      expectedTotalAmount?: number;
      fallbackOffer?: BookingFlightOffer;
      simulateScenario?: 'normal' | 'expired' | 'price_changed' | 'failed';
    }
  ): Promise<GetOfferResult> {
    return getMockBookingOffer({
      offerId,
      fallbackOffer: context?.fallbackOffer,
      expectedTotalAmount: context?.expectedTotalAmount,
      simulateScenario: context?.simulateScenario,
    });
  }

  async createOrder(req: BookingConfirmRequest): Promise<BookingConfirmation> {
    return createMockBookingConfirmation(req, getBookingDataMode());
  }

  async getOrder(orderId: string): Promise<BookingOrderRecord | null> {
    return getMockOrderRecord(orderId);
  }
}

export class DuffelBackedProvider implements FlightBookingProvider {
  readonly mode = 'duffel' as const;
  readonly displayName = 'Duffel Flights Provider';

  private createClient() {
    return new DuffelBookingProvider(getBookingDataMode());
  }

  supportsRouteRegion(originCountry: string, destinationCountry: string) {
    const isIndiaDomestic =
      originCountry === 'India' && destinationCountry === 'India';
    if (isIndiaDomestic) {
      return {
        supported: false,
        note: 'Duffel has limited direct Indian domestic LCC coverage (IndiGo/Akasa). Prefer Amadeus + local consolidator + Razorpay/Cashfree for UPI.',
      };
    }
    return {
      supported: true,
      note: 'US/UK/EU and international airlines supported via Duffel.',
    };
  }

  async searchFlights(query: BookingSearchQuery): Promise<BookingSearchResult> {
    return this.createClient().searchFlights(query, getBookingProviderInfo());
  }

  async getOffer(
    offerId: string,
    context?: {
      expectedTotalAmount?: number;
      fallbackOffer?: BookingFlightOffer;
    }
  ): Promise<GetOfferResult> {
    return this.createClient().getOffer(offerId, context);
  }

  async createOrder(req: BookingConfirmRequest): Promise<BookingConfirmation> {
    return this.createClient().createOrder(req);
  }

  async getOrder(orderId: string): Promise<BookingOrderRecord | null> {
    return this.createClient().getOrder(orderId);
  }

  async getSeatMaps(offerId: string): Promise<SeatMapOption[]> {
    return this.createClient().getSeatMaps(offerId);
  }
}

/**
 * Future Provider Slot: Amadeus Self-Service Flight Offers API
 * Plugs directly into FlightBookingProvider with zero UI changes.
 */
export class AmadeusBookingProviderStub implements FlightBookingProvider {
  readonly mode = 'amadeus' as const;
  readonly displayName = 'Amadeus Self-Service (Ready to Connect)';

  supportsRouteRegion(originCountry: string, destinationCountry: string) {
    const isIndiaDomestic =
      originCountry === 'India' && destinationCountry === 'India';
    return {
      supported: true,
      note: isIndiaDomestic
        ? 'Covers Air India natively; pair with Razorpay/Cashfree for UPI checkout and an India LCC consolidator if full IndiGo coverage is required.'
        : 'Covers global GDS airlines cleanly via /v2/shopping/flight-offers.',
    };
  }

  async searchFlights(): Promise<BookingSearchResult> {
    throw new BookingProviderError(
      'BOOKING_FAILED',
      'Amadeus adapter is not active yet. Set DUFFEL_ACCESS_TOKEN or BOOKING_DATA_MODE=mock.'
    );
  }

  async getOffer(): Promise<GetOfferResult> {
    throw new BookingProviderError(
      'BOOKING_FAILED',
      'Amadeus getOffer is not active yet.'
    );
  }

  async createOrder(): Promise<BookingConfirmation> {
    throw new BookingProviderError(
      'BOOKING_FAILED',
      'Amadeus createOrder is not active yet.'
    );
  }

  async getOrder(): Promise<BookingOrderRecord | null> {
    return null;
  }
}

export { BookingProviderError };

