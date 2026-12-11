import type {
  BookingConfirmation,
  BookingConfirmRequest,
  BookingFlightOffer,
  BookingOrderRecord,
  BookingSearchQuery,
  BookingSearchResult,
  GetOfferResult,
  SeatMapOption,
} from '../../src/types/booking.ts';
import {
  BookingProviderError,
  DuffelBackedProvider,
  FlightBookingProvider,
  getBookingDataMode,
  getBookingProviderInfo,
  MockFlightBookingProvider,
} from './adapters.ts';

const mockProvider = new MockFlightBookingProvider();
const duffelProvider = new DuffelBackedProvider();

function getActiveBookingProvider(): FlightBookingProvider {
  const info = getBookingProviderInfo();
  if (info.activeMode === 'duffel') {
    return duffelProvider;
  }
  return mockProvider;
}

export { BookingProviderError, getBookingDataMode, getBookingProviderInfo };

export async function searchBookingFlights(
  query: BookingSearchQuery
): Promise<BookingSearchResult> {
  return getActiveBookingProvider().searchFlights(query);
}

export async function getBookingOffer(
  offerId: string,
  context?: {
    expectedTotalAmount?: number;
    fallbackOffer?: BookingFlightOffer;
    simulateScenario?: 'normal' | 'expired' | 'price_changed' | 'failed';
  }
): Promise<GetOfferResult> {
  return getActiveBookingProvider().getOffer(offerId, context);
}

export async function createBookingOrder(
  req: BookingConfirmRequest
): Promise<BookingConfirmation> {
  return getActiveBookingProvider().createOrder(req);
}

export async function getBookingOrder(
  orderId: string
): Promise<BookingOrderRecord | null> {
  const active = getActiveBookingProvider();
  const found = await active.getOrder(orderId);
  if (found) return found;
  if (active.mode !== 'mock') {
    return mockProvider.getOrder(orderId);
  }
  return null;
}

export async function getBookingSeatMaps(
  offerId: string
): Promise<SeatMapOption[]> {
  const active = getActiveBookingProvider();
  if (active.getSeatMaps) {
    return active.getSeatMaps(offerId);
  }
  return [];
}

/** Backwards-compatible alias for Stage 1 callers. */
export async function confirmTestBooking(
  req: BookingConfirmRequest
): Promise<BookingConfirmation> {
  return createBookingOrder(req);
}

