import { findAirportByIata } from '../../src/data/airports.ts';
import { computeBookingCalmScore } from '../../src/lib/bookingRanking.ts';
import type {
  BookingConfirmation,
  BookingConfirmRequest,
  BookingCurrency,
  BookingDataMode,
  BookingFailureCode,
  BookingFlightOffer,
  BookingOrderRecord,
  BookingProviderInfo,
  BookingSearchQuery,
  BookingSearchResult,
  GetOfferResult,
  SeatMapOption,
} from '../../src/types/booking.ts';

const DUFFEL_BASE_URL = 'https://api.duffel.com';
const DUFFEL_VERSION = 'v2';

export class BookingProviderError extends Error {
  readonly code: BookingFailureCode;
  readonly httpStatus: number;
  readonly previousTotal?: number;
  readonly updatedTotal?: number;
  readonly updatedOffer?: BookingFlightOffer | null;

  constructor(
    code: BookingFailureCode,
    message: string,
    options?: {
      httpStatus?: number;
      previousTotal?: number;
      updatedTotal?: number;
      updatedOffer?: BookingFlightOffer | null;
    }
  ) {
    super(message);
    this.name = 'BookingProviderError';
    this.code = code;
    this.httpStatus = options?.httpStatus ?? 400;
    this.previousTotal = options?.previousTotal;
    this.updatedTotal = options?.updatedTotal;
    this.updatedOffer = options?.updatedOffer;
  }
}

function parseIsoDurationMinutes(iso?: string): number {
  if (!iso) return 150;
  const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(iso);
  if (!m) return 150;
  const days = Number(m[1] || 0);
  const hours = Number(m[2] || 0);
  const mins = Number(m[3] || 0);
  return Math.max(45, days * 24 * 60 + hours * 60 + mins);
}

function normalizeCurrency(raw?: string): BookingCurrency {
  const upper = (raw || 'USD').toUpperCase();
  if (upper === 'INR' || upper === 'GBP' || upper === 'EUR' || upper === 'USD') {
    return upper;
  }
  return 'USD';
}

function toClockHHMM(isoStr?: string): string {
  if (!isoStr) return '09:00';
  const timeMatch = /T(\d{2}:\d{2})/.exec(isoStr);
  return timeMatch ? timeMatch[1] : '09:00';
}

interface DuffelSegment {
  origin?: { iata_code?: string };
  destination?: { iata_code?: string };
  departing_at?: string;
  arriving_at?: string;
  marketing_carrier?: { name?: string; iata_code?: string };
  operating_carrier?: { name?: string; iata_code?: string };
  marketing_carrier_flight_number?: string;
}

interface DuffelSlice {
  duration?: string;
  segments?: DuffelSegment[];
}

interface DuffelOfferRaw {
  id: string;
  total_amount: string;
  base_amount?: string;
  tax_amount?: string;
  total_currency: string;
  expires_at?: string;
  owner?: { name?: string; iata_code?: string };
  passengers?: Array<{ id: string }>;
  slices?: DuffelSlice[];
  conditions?: {
    change_before_departure?: { allowed?: boolean; penalty_amount?: string | null };
  };
}

function normalizeDuffelOffer(
  raw: DuffelOfferRaw,
  query: BookingSearchQuery,
  directBaselineMinutes: number
): BookingFlightOffer {
  const origin = findAirportByIata(query.originIata) || findAirportByIata('LHR')!;
  const destination =
    findAirportByIata(query.destinationIata) || findAirportByIata('JFK')!;

  const slice = raw.slices?.[0];
  const segments = slice?.segments || [];
  const firstSeg = segments[0];
  const lastSeg = segments[segments.length - 1] || firstSeg;

  const stops = Math.max(0, segments.length - 1);
  const stopAirports = segments
    .slice(0, -1)
    .map((s) => s.destination?.iata_code || '')
    .filter(Boolean);

  let connectionMinutes: number | undefined;
  if (segments.length >= 2 && firstSeg?.arriving_at && segments[1]?.departing_at) {
    const t1 = Date.parse(firstSeg.arriving_at);
    const t2 = Date.parse(segments[1].departing_at);
    if (!Number.isNaN(t1) && !Number.isNaN(t2) && t2 > t1) {
      connectionMinutes = Math.round((t2 - t1) / 60000);
    }
  }

  const depIso = firstSeg?.departing_at;
  const arrIso = lastSeg?.arriving_at;
  const departureTime = toClockHHMM(depIso);
  const arrivalTime = toClockHHMM(arrIso);
  const durationMinutes = parseIsoDurationMinutes(slice?.duration);

  const airline =
    raw.owner?.name ||
    firstSeg?.marketing_carrier?.name ||
    firstSeg?.operating_carrier?.name ||
    'Airline';
  const airlineCode = (
    raw.owner?.iata_code ||
    firstSeg?.marketing_carrier?.iata_code ||
    'XX'
  ).toUpperCase();
  const flightNumSuffix = firstSeg?.marketing_carrier_flight_number || '100';
  const flightNumber = `${airlineCode}${flightNumSuffix}`;

  const travelers = Math.max(1, query.travelers || 1);
  const currency = normalizeCurrency(raw.total_currency);
  const totalForAllTravelers = Math.round(Number(raw.total_amount || 0));
  const totalPerPerson = Math.round(totalForAllTravelers / travelers);
  const baseTotal = raw.base_amount
    ? Math.round(Number(raw.base_amount))
    : Math.round(totalForAllTravelers * 0.82);
  const taxTotal = raw.tax_amount
    ? Math.round(Number(raw.tax_amount))
    : Math.max(0, totalForAllTravelers - baseTotal);
  const baseFarePerPerson = Math.round(baseTotal / travelers);
  const taxesAndFeesPerPerson = Math.max(0, totalPerPerson - baseFarePerPerson || Math.round(taxTotal / travelers));

  const freeChanges = Boolean(
    raw.conditions?.change_before_departure?.allowed &&
      (!raw.conditions.change_before_departure.penalty_amount ||
        Number(raw.conditions.change_before_departure.penalty_amount) === 0)
  );

  const calmScore = computeBookingCalmScore({
    stops,
    connectionMinutes,
    durationMinutes,
    directBaselineMinutes,
    departureTime,
    arrivalTime,
    freeChanges,
  });

  const plainReliabilityLine =
    stops === 0
      ? 'Direct flight — calm schedule with no airport transfers.'
      : connectionMinutes && connectionMinutes < 60
        ? `Cheaper, but only ${connectionMinutes} minutes to connect in ${stopAirports[0] || 'hub'}.`
        : `${stops} stop in ${stopAirports.join(', ')} with ${connectionMinutes ?? 90} minutes to connect.`;

  const bagFee =
    currency === 'INR' ? 1200 : currency === 'GBP' ? 30 : currency === 'EUR' ? 32 : 35;

  return {
    id: raw.id,
    airline,
    airlineCode,
    flightNumber,
    origin,
    destination,
    date: query.date,
    departureTime,
    arrivalTime,
    departureLocalIso: depIso,
    arrivalLocalIso: arrIso,
    durationMinutes,
    stops,
    stopAirports,
    connectionMinutes,
    plainFareLabel: freeChanges ? 'Flexible fare with changes allowed' : 'Standard fare',
    plainReliabilityLine,
    whyThisOption:
      stops === 0
        ? 'Nonstop flight with predictable timing and full taxes shown up front.'
        : 'Lower fare with one connection; check connection time before picking.',
    calmScore,
    onTimeDataAvailable: false,
    currency,
    baseFarePerPerson,
    taxesAndFeesPerPerson,
    checkedBagFeePerPerson: bagFee,
    totalPerPerson,
    totalForAllTravelers,
    travelers,
    included: {
      bagLabel: '1 carry-on bag included (checked bag depends on fare)',
      checkedBagIncluded: false,
      mealsLabel: durationMinutes > 240 ? 'Meals typically served onboard' : 'Snacks/drinks onboard',
      changesLabel: freeChanges ? 'Free date changes' : 'Changes follow airline fare rules',
      freeChanges,
    },
    seatsLeftLabel: 'Live airline availability',
    externalBookingUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
      `Flights from ${origin.iata} to ${destination.iata} on ${query.date} ${airline}`
    )}`,
    providerMode: 'duffel',
    duffelPassengerIds: (raw.passengers || []).map((p) => p.id),
  };
}

export class DuffelBookingProvider {
  readonly mode = 'duffel' as const;
  readonly displayName = 'Duffel Flights API';

  constructor(private readonly dataMode: BookingDataMode) {}

  private getToken(): string {
    const token = process.env.DUFFEL_ACCESS_TOKEN?.trim() || '';
    if (!token) {
      throw new BookingProviderError(
        'BOOKING_FAILED',
        'Flight search token is not configured on the server yet.'
      );
    }
    if (this.dataMode === 'test' && token.startsWith('duffel_live_')) {
      throw new BookingProviderError(
        'BOOKING_FAILED',
        'Safety block: Test mode cannot use a live Duffel payment token.'
      );
    }
    return token;
  }

  private async request<T>(
    path: string,
    init?: RequestInit
  ): Promise<{ ok: boolean; status: number; data: T & { errors?: Array<{ code?: string; message?: string; title?: string }> } }> {
    const token = this.getToken();
    const res = await fetch(`${DUFFEL_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Duffel-Version': DUFFEL_VERSION,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
    });
    const json = (await res.json().catch(() => ({}))) as T & {
      errors?: Array<{ code?: string; message?: string; title?: string }>;
    };
    return { ok: res.ok, status: res.status, data: json };
  }

  async searchFlights(
    query: BookingSearchQuery,
    providerInfo: BookingProviderInfo
  ): Promise<BookingSearchResult> {
    const passengers = Array.from({ length: Math.min(9, Math.max(1, query.travelers || 1)) }, () => ({
      type: 'adult',
    }));

    const response = await this.request<{
      data?: { offers?: DuffelOfferRaw[] };
    }>('/air/offer_requests?return_offers=true', {
      method: 'POST',
      body: JSON.stringify({
        data: {
          slices: [
            {
              origin: query.originIata,
              destination: query.destinationIata,
              departure_date: query.date,
            },
          ],
          passengers,
          cabin_class: 'economy',
        },
      }),
    });

    if (!response.ok) {
      const msg =
        response.data?.errors?.[0]?.message ||
        'We could not reach the airline search right now. Please try again.';
      throw new BookingProviderError('BOOKING_FAILED', msg, {
        httpStatus: response.status,
      });
    }

    const rawOffers = (response.data?.data?.offers || []).slice(0, 12);
    const durations = rawOffers.map((o) =>
      parseIsoDurationMinutes(o.slices?.[0]?.duration)
    );
    const baseline = durations.length > 0 ? Math.min(...durations) : 150;

    return {
      query,
      offers: rawOffers.map((raw) => normalizeDuffelOffer(raw, query, baseline)),
      providerInfo,
      searchedAt: new Date().toISOString(),
    };
  }

  async getOffer(
    offerId: string,
    context?: { expectedTotalAmount?: number; fallbackOffer?: BookingFlightOffer }
  ): Promise<GetOfferResult> {
    const checkedAt = new Date().toISOString();
    const response = await this.request<{ data?: DuffelOfferRaw }>(
      `/air/offers/${encodeURIComponent(offerId)}`
    );

    if (!response.ok || !response.data?.data) {
      const code = response.data?.errors?.[0]?.code || '';
      if (response.status === 404 || response.status === 410 || code.includes('expired')) {
        return {
          status: 'expired',
          offer: null,
          message: 'This flight offer expired. We will search for fresh prices now.',
          checkedAt,
        };
      }
      throw new BookingProviderError(
        'BOOKING_FAILED',
        response.data?.errors?.[0]?.message || 'Could not check this flight offer.',
        { httpStatus: response.status }
      );
    }

    const raw = response.data.data;
    const baseOffer = context?.fallbackOffer;
    const fallbackQuery: BookingSearchQuery = {
      originIata: baseOffer?.origin.iata || raw.slices?.[0]?.segments?.[0]?.origin?.iata_code || 'LHR',
      destinationIata:
        baseOffer?.destination.iata ||
        raw.slices?.[0]?.segments?.[raw.slices[0].segments.length - 1]?.destination?.iata_code ||
        'JFK',
      date: baseOffer?.date || new Date().toISOString().slice(0, 10),
      travelers: Math.max(1, raw.passengers?.length || baseOffer?.travelers || 1),
    };
    const normalized = normalizeDuffelOffer(
      raw,
      fallbackQuery,
      baseOffer?.durationMinutes || 150
    );

    if (
      typeof context?.expectedTotalAmount === 'number' &&
      Math.abs(normalized.totalForAllTravelers - context.expectedTotalAmount) >= 1
    ) {
      return {
        status: 'price_changed',
        offer: normalized,
        previousTotal: context.expectedTotalAmount,
        updatedTotal: normalized.totalForAllTravelers,
        message: 'The airline updated this flight price while we checked.',
        checkedAt,
      };
    }

    return {
      status: 'available',
      offer: normalized,
      checkedAt,
    };
  }

  async getSeatMaps(offerId: string): Promise<SeatMapOption[]> {
    const response = await this.request<{
      data?: Array<{
        cabins?: Array<{
          cabin_class?: string;
          rows?: Array<{
            sections?: Array<{
              elements?: Array<{
                type?: string;
                designator?: string;
                available_services?: Array<{
                  total_amount?: string;
                  total_currency?: string;
                }>;
              }>;
            }>;
          }>;
        }>;
      }>;
    }>(`/air/seat_maps?offer_id=${encodeURIComponent(offerId)}`);

    if (!response.ok || !Array.isArray(response.data?.data)) {
      return [];
    }

    const seats: SeatMapOption[] = [];
    for (const map of response.data.data) {
      for (const cabin of map.cabins || []) {
        for (const row of cabin.rows || []) {
          for (const sec of row.sections || []) {
            for (const el of sec.elements || []) {
              if (el.type === 'seat' && el.designator) {
                const svc = el.available_services?.[0];
                seats.push({
                  designator: el.designator,
                  cabinClass: cabin.cabin_class || 'economy',
                  extraFee: svc?.total_amount ? Math.round(Number(svc.total_amount)) : 0,
                  currency: normalizeCurrency(svc?.total_currency),
                  available: Boolean(svc),
                });
                if (seats.length >= 24) return seats;
              }
            }
          }
        }
      }
    }
    return seats;
  }

  async createOrder(req: BookingConfirmRequest): Promise<BookingConfirmation> {
    // Re-check live offer price and availability right before booking
    const check = await this.getOffer(req.offerId, {
      expectedTotalAmount: req.expectedTotalAmount ?? req.offer.totalForAllTravelers,
      fallbackOffer: req.offer,
    });

    if (check.status === 'expired' || !check.offer) {
      throw new BookingProviderError(
        'OFFER_EXPIRED',
        'That airline offer expired. Let us find the latest flights for you.',
        { httpStatus: 410 }
      );
    }

    if (check.status === 'price_changed' && !req.confirmNewPrice) {
      throw new BookingProviderError(
        'PRICE_CHANGED',
        'The airline updated the price for this flight. Please confirm the new total to continue.',
        {
          httpStatus: 409,
          previousTotal: check.previousTotal,
          updatedTotal: check.updatedTotal,
          updatedOffer: check.offer,
        }
      );
    }

    if (this.dataMode === 'test' && !this.getToken().startsWith('duffel_test_')) {
      throw new BookingProviderError(
        'BOOKING_FAILED',
        'Test mode blocked this order because the server token is not a duffel_test token.'
      );
    }

    const activeOffer = check.offer;
    const nameParts = req.traveler.fullName.trim().split(/\s+/);
    const givenName = nameParts[0] || 'Traveler';
    const familyName = nameParts.slice(1).join(' ') || givenName;
    const passengerIds =
      activeOffer.duffelPassengerIds && activeOffer.duffelPassengerIds.length > 0
        ? activeOffer.duffelPassengerIds
        : Array.from({ length: Math.max(1, req.travelers) }, (_, i) => `pas_${i}`);

    const phone = req.traveler.phone?.trim() || '+15555550100';
    const bornOn =
      req.traveler.dateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(req.traveler.dateOfBirth)
        ? req.traveler.dateOfBirth
        : '1965-01-01';

    const orderRes = await this.request<{
      data?: {
        id: string;
        booking_reference?: string;
        created_at?: string;
        total_amount?: string;
        total_currency?: string;
      };
    }>('/air/orders', {
      method: 'POST',
      body: JSON.stringify({
        data: {
          type: 'instant',
          selected_offers: [activeOffer.id],
          payments: [
            {
              type: 'balance',
              currency: activeOffer.currency,
              amount: String(activeOffer.totalForAllTravelers),
            },
          ],
          passengers: passengerIds.map((id, idx) => ({
            id,
            title: 'mr',
            gender: 'm',
            given_name: idx === 0 ? givenName : `${givenName} ${idx + 1}`,
            family_name: familyName,
            born_on: bornOn,
            email: req.traveler.email.trim(),
            phone_number: phone.startsWith('+') ? phone : `+1${phone.replace(/\D/g, '') || '5555550100'}`,
          })),
        },
      }),
    });

    if (!orderRes.ok || !orderRes.data?.data) {
      const errCode = orderRes.data?.errors?.[0]?.code || '';
      const errMsg =
        orderRes.data?.errors?.[0]?.message ||
        'We could not finish that booking right now. Please try again.';
      if (errCode.includes('expired') || orderRes.status === 410) {
        throw new BookingProviderError('OFFER_EXPIRED', errMsg, { httpStatus: 410 });
      }
      if (errCode.includes('price') || orderRes.status === 409) {
        throw new BookingProviderError('PRICE_CHANGED', errMsg, { httpStatus: 409 });
      }
      throw new BookingProviderError('BOOKING_FAILED', errMsg, {
        httpStatus: orderRes.status || 400,
      });
    }

    const order = orderRes.data.data;
    const confirmationCode = order.booking_reference || `DF${order.id.slice(-4).toUpperCase()}`;
    const totalPaid = order.total_amount
      ? Math.round(Number(order.total_amount))
      : activeOffer.totalForAllTravelers;

    const isTestBooking = this.dataMode !== 'live';
    const bagText = activeOffer.included.bagLabel;

    return {
      orderId: order.id,
      provider: 'duffel',
      mode: this.dataMode,
      confirmationCode,
      offer: activeOffer,
      traveler: req.traveler,
      bookingSummary: {
        orderId: order.id,
        provider: 'duffel',
        mode: this.dataMode,
        confirmationCode,
        currency: normalizeCurrency(order.total_currency || activeOffer.currency),
        baseFareTotal: activeOffer.baseFarePerPerson * req.travelers,
        taxesAndFeesTotal: activeOffer.taxesAndFeesPerPerson * req.travelers,
        bagFeeTotal: 0,
        totalPaid,
        plainFareLabel: activeOffer.plainFareLabel,
        includedSummary: `${bagText} · ${activeOffer.included.mealsLabel} · ${activeOffer.included.changesLabel}`,
        seatPreference: req.traveler.seatPreference,
        mealPreference: req.traveler.mealPreference,
        isTestBooking,
        bookedAt: order.created_at || new Date().toISOString(),
        externalBookingUrl: activeOffer.externalBookingUrl,
      },
    };
  }

  async getOrder(orderId: string): Promise<BookingOrderRecord | null> {
    const res = await this.request<{
      data?: {
        id: string;
        booking_reference?: string;
        created_at?: string;
        total_amount?: string;
        total_currency?: string;
        cancelled_at?: string | null;
        slices?: DuffelSlice[];
      };
    }>(`/air/orders/${encodeURIComponent(orderId)}`);

    if (!res.ok || !res.data?.data) return null;
    const raw = res.data.data;
    const seg = raw.slices?.[0]?.segments?.[0];
    const lastSeg =
      raw.slices?.[0]?.segments?.[
        Math.max(0, (raw.slices?.[0]?.segments?.length || 1) - 1)
      ];
    const airlineCode = (seg?.marketing_carrier?.iata_code || 'XX').toUpperCase();

    return {
      orderId: raw.id,
      confirmationCode: raw.booking_reference || raw.id.slice(-6).toUpperCase(),
      provider: 'duffel',
      mode: this.dataMode,
      status: raw.cancelled_at ? 'canceled' : 'confirmed',
      isTestOrder: this.dataMode !== 'live',
      flightNumber: `${airlineCode}${seg?.marketing_carrier_flight_number || '100'}`,
      airline: seg?.marketing_carrier?.name || 'Airline',
      originIata: seg?.origin?.iata_code || 'LHR',
      destinationIata: lastSeg?.destination?.iata_code || 'JFK',
      date: (seg?.departing_at || new Date().toISOString()).slice(0, 10),
      departureTime: toClockHHMM(seg?.departing_at),
      arrivalTime: toClockHHMM(lastSeg?.arriving_at),
      totalAmount: Math.round(Number(raw.total_amount || 0)),
      currency: normalizeCurrency(raw.total_currency),
      createdAt: raw.created_at || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
}
