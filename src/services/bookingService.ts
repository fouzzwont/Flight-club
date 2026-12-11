import {
  createMockBookingConfirmation,
  generateMockBookingOffers,
  getMockBookingOffer,
  getMockOrderRecord,
} from '../../server/booking/mockBookingProvider';
import {
  BookingConfirmation,
  BookingConfirmRequest,
  BookingFailureCode,
  BookingFlightOffer,
  BookingOrderRecord,
  BookingProviderInfo,
  BookingSearchQuery,
  BookingSearchResult,
  GetOfferResult,
  SeatMapOption,
} from '../types/booking';

export class BookingClientError extends Error {
  readonly code: BookingFailureCode;
  readonly previousTotal?: number;
  readonly updatedTotal?: number;
  readonly updatedOffer?: BookingFlightOffer | null;

  constructor(
    code: BookingFailureCode,
    message: string,
    extra?: {
      previousTotal?: number;
      updatedTotal?: number;
      updatedOffer?: BookingFlightOffer | null;
    }
  ) {
    super(message);
    this.name = 'BookingClientError';
    this.code = code;
    this.previousTotal = extra?.previousTotal;
    this.updatedTotal = extra?.updatedTotal;
    this.updatedOffer = extra?.updatedOffer;
  }
}

export async function getBookingProviderInfoApi(): Promise<BookingProviderInfo> {
  try {
    const res = await fetch('/api/booking/provider-info');
    if (res.ok) {
      return (await res.json()) as BookingProviderInfo;
    }
  } catch {
    // Fallback below
  }
  return {
    activeMode: 'mock',
    bookingDataMode: 'mock',
    isTestMode: false,
    providerLabel: 'Sample availability (offline device mode)',
    duffelConfigured: false,
    amadeusConfigured: false,
    indiaAndUpiGuidance:
      'Neither Duffel nor Amadeus processes UPI directly. Pair Amadeus or an India consolidator with Razorpay or Cashfree for UPI.',
  };
}

export async function searchBookingFlightsApi(
  query: BookingSearchQuery
): Promise<BookingSearchResult> {
  try {
    const res = await fetch('/api/booking/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(query),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new BookingClientError(
        'BOOKING_FAILED',
        payload.error || 'Could not search flights right now.'
      );
    }
    return (await res.json()) as BookingSearchResult;
  } catch (err) {
    if (
      typeof navigator !== 'undefined' &&
      (!navigator.onLine || err instanceof TypeError)
    ) {
      return {
        query,
        offers: generateMockBookingOffers(query),
        providerInfo: {
          activeMode: 'mock',
          bookingDataMode: 'mock',
          isTestMode: false,
          providerLabel: 'Sample availability (offline device mode)',
          duffelConfigured: false,
          amadeusConfigured: false,
          indiaAndUpiGuidance:
            'Connect Duffel or Amadeus on your server or Firebase Cloud Functions proxy.',
        },
        searchedAt: new Date().toISOString(),
      };
    }
    throw err;
  }
}

export async function getBookingOfferApi(params: {
  offerId: string;
  expectedTotalAmount?: number;
  fallbackOffer?: BookingFlightOffer;
}): Promise<GetOfferResult> {
  try {
    const res = await fetch('/api/booking/offer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new BookingClientError(
        (payload.code as BookingFailureCode) || 'BOOKING_FAILED',
        payload.error || 'Could not check flight fare.',
        payload
      );
    }
    return (await res.json()) as GetOfferResult;
  } catch (err) {
    if (
      typeof navigator !== 'undefined' &&
      (!navigator.onLine || err instanceof TypeError)
    ) {
      return getMockBookingOffer(params);
    }
    throw err;
  }
}

export async function getBookingSeatMapsApi(
  offerId: string
): Promise<SeatMapOption[]> {
  try {
    const res = await fetch(`/api/booking/seat-maps/${encodeURIComponent(offerId)}`);
    if (!res.ok) return [];
    const json = (await res.json()) as { seats?: SeatMapOption[] };
    return Array.isArray(json.seats) ? json.seats : [];
  } catch {
    return [];
  }
}

export async function createBookingOrderApi(
  req: BookingConfirmRequest
): Promise<BookingConfirmation> {
  try {
    const res = await fetch('/api/booking/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as {
        code?: BookingFailureCode;
        error?: string;
        previousTotal?: number;
        updatedTotal?: number;
        updatedOffer?: BookingFlightOffer | null;
      };
      throw new BookingClientError(
        payload.code || 'BOOKING_FAILED',
        payload.error || 'We could not finish your booking. Please try again.',
        {
          previousTotal: payload.previousTotal,
          updatedTotal: payload.updatedTotal,
          updatedOffer: payload.updatedOffer,
        }
      );
    }
    return (await res.json()) as BookingConfirmation;
  } catch (err) {
    if (
      typeof navigator !== 'undefined' &&
      (!navigator.onLine || err instanceof TypeError)
    ) {
      return createMockBookingConfirmation(req, 'mock');
    }
    throw err;
  }
}

export async function getBookingOrderApi(
  orderId: string
): Promise<BookingOrderRecord | null> {
  try {
    const res = await fetch(`/api/booking/order/${encodeURIComponent(orderId)}`);
    if (!res.ok) return null;
    return (await res.json()) as BookingOrderRecord;
  } catch {
    return getMockOrderRecord(orderId);
  }
}

/** Backwards-compatible alias kept for callers expecting confirmTestBookingApi. */
export async function confirmTestBookingApi(
  req: BookingConfirmRequest
): Promise<BookingConfirmation> {
  return createBookingOrderApi(req);
}

