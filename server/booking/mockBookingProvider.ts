import { AIRLINES, findAirportByIata } from '../../src/data/airports.ts';
import { computeBookingCalmScore } from '../../src/lib/bookingRanking.ts';
import type {
  BookingConfirmation,
  BookingConfirmRequest,
  BookingCurrency,
  BookingDataMode,
  BookingFlightOffer,
  BookingOrderRecord,
  BookingSearchQuery,
  GetOfferResult,
} from '../../src/types/booking.ts';
import type { Airport } from '../../src/types/flightClub.ts';
import { BookingProviderError } from './duffelBookingProvider.ts';

const mockOrderStore = new Map<string, BookingOrderRecord>();

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function distanceKmBetweenAirports(a: Airport, b: Airport): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sin1 = Math.sin(dLat / 2);
  const sin2 = Math.sin(dLon / 2);
  const h =
    sin1 * sin1 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sin2 * sin2;
  return Math.max(250, Math.round(2 * R * Math.asin(Math.sqrt(h))));
}

function addMinutesClock(hhmm: string, mins: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const total = (Number(hStr) * 60 + Number(mStr) + mins + 24 * 60) % (24 * 60);
  const h = Math.floor(total / 60)
    .toString()
    .padStart(2, '0');
  const m = (total % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function pickRouteCurrency(origin: Airport, dest: Airport): BookingCurrency {
  if (origin.country === 'India' && dest.country === 'India') return 'INR';
  if (origin.region === 'UK' && dest.region === 'UK') return 'GBP';
  if (origin.region === 'EU' && dest.region === 'EU') return 'EUR';
  return 'USD';
}

function pickRouteAirlines(origin: Airport, dest: Airport) {
  const preferRegions = new Set<string>([origin.region, dest.region]);
  const primaryMatches = AIRLINES.filter((a) => preferRegions.has(a.region));
  const globalMatches = AIRLINES.filter((a) => a.region === 'OTHER');
  const combined = [...primaryMatches, ...globalMatches, ...AIRLINES];
  const unique: typeof AIRLINES = [];
  const seen = new Set<string>();
  for (const al of combined) {
    if (!seen.has(al.code)) {
      seen.add(al.code);
      unique.push(al);
    }
  }
  return unique.slice(0, 6);
}

function pickStopHub(origin: Airport, dest: Airport): string {
  const exclude = new Set([origin.iata, dest.iata]);
  if (origin.region === 'IN' || dest.region === 'IN') {
    for (const candidate of ['BLR', 'DEL', 'BOM', 'DXB']) {
      if (!exclude.has(candidate)) return candidate;
    }
  }
  if (origin.region === 'US' || dest.region === 'US') {
    for (const candidate of ['ORD', 'BOS', 'LHR', 'AMS']) {
      if (!exclude.has(candidate)) return candidate;
    }
  }
  for (const candidate of ['AMS', 'FRA', 'DXB', 'LHR']) {
    if (!exclude.has(candidate)) return candidate;
  }
  return 'FRA';
}

function buildPrefilledBookingUrl(params: {
  originIata: string;
  destinationIata: string;
  date: string;
  travelers: number;
  airlineName: string;
}): string {
  const queryText = `Flights from ${params.originIata} to ${params.destinationIata} on ${params.date} oneway ${params.travelers} adult ${params.airlineName}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(queryText)}`;
}

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 100000;
  }
  return h;
}

export function generateMockBookingOffers(
  query: BookingSearchQuery
): BookingFlightOffer[] {
  const origin =
    findAirportByIata(query.originIata) || findAirportByIata('LHR')!;
  const destination =
    findAirportByIata(query.destinationIata) || findAirportByIata('JFK')!;
  const travelers = Math.min(9, Math.max(1, Math.round(query.travelers || 1)));
  const date = query.date || new Date().toISOString().slice(0, 10);

  const km = distanceKmBetweenAirports(origin, destination);
  const directDuration = Math.max(70, Math.round((km / 760) * 60 + 35));
  const currency = pickRouteCurrency(origin, destination);
  const airlines = pickRouteAirlines(origin, destination);
  const stopHub = pickStopHub(origin, destination);
  const seed = hashSeed(`${origin.iata}-${destination.iata}-${date}`);

  // Scale honest route base price in the route currency
  const baseUsd = Math.round(85 + km * 0.082 + (seed % 35));
  const currencyFactor =
    currency === 'INR'
      ? 42
      : currency === 'GBP'
        ? 0.78
        : currency === 'EUR'
          ? 0.92
          : 1;

  const roundMoney = (usdVal: number): number => {
    const raw = usdVal * currencyFactor;
    if (currency === 'INR') return Math.max(2400, Math.round(raw / 50) * 50);
    return Math.max(49, Math.round(raw));
  };

  const checkedBagFee =
    currency === 'INR' ? 1200 : currency === 'GBP' ? 30 : currency === 'EUR' ? 32 : 35;

  const al0 = airlines[0] || AIRLINES[0];
  const al1 = airlines[1] || airlines[0] || AIRLINES[1];
  const al2 = airlines[2] || airlines[0] || AIRLINES[2];
  const al3 = airlines[3] || airlines[1] || AIRLINES[3];

  const templates: Array<{
    idSuffix: string;
    airline: (typeof AIRLINES)[number];
    flightNum: string;
    dep: string;
    dur: number;
    stops: number;
    stopAirports: string[];
    connectionMinutes?: number;
    usdBase: number;
    taxRatio: number;
    plainFareLabel: string;
    plainReliabilityLine: string;
    whyThisOption: string;
    bagLabel: string;
    checkedBagIncluded: boolean;
    mealsLabel: string;
    changesLabel: string;
    freeChanges: boolean;
    seatsLeftLabel: string;
  }> = [
    {
      idSuffix: 'direct-calm',
      airline: al0,
      flightNum: `${al0.code}${110 + (seed % 70)}`,
      dep: '09:30',
      dur: directDuration,
      stops: 0,
      stopAirports: [],
      usdBase: baseUsd + 38,
      taxRatio: 0.16,
      plainFareLabel: 'Standard fare with carry-on bag',
      plainReliabilityLine: 'Direct, leaves on time most days.',
      whyThisOption:
        'Nonstop morning flight with carry-on bag included, no gate dashes, and easy free date changes if plans shift.',
      bagLabel: '1 carry-on bag + personal item included',
      checkedBagIncluded: false,
      mealsLabel: directDuration > 240 ? 'Warm meal & drinks included' : 'Free water and light snack',
      changesLabel: 'Free date change if plans shift',
      freeChanges: true,
      seatsLeftLabel: '6 seats left at this price',
    },
    {
      idSuffix: 'cheapest-light',
      airline: al2,
      flightNum: `${al2.code}${402 + (seed % 85)}`,
      dep: '05:15',
      dur: directDuration + 15,
      stops: 0,
      stopAirports: [],
      usdBase: Math.round(baseUsd * 0.74),
      taxRatio: 0.18,
      plainFareLabel: 'Cheapest fare, no free bag',
      plainReliabilityLine: 'Direct early flight (before 6 AM) — carry-on costs extra.',
      whyThisOption:
        'Lowest nonstop fare shown, best if you travel light with one small under-seat bag and do not mind an early airport start.',
      bagLabel: '1 small under-seat bag only (no free carry-on)',
      checkedBagIncluded: false,
      mealsLabel: 'Water free, snacks cost extra',
      changesLabel: 'No free changes',
      freeChanges: false,
      seatsLeftLabel: '3 seats left at this price',
    },
    {
      idSuffix: 'flex-bag',
      airline: al1,
      flightNum: `${al1.code}${214 + (seed % 60)}`,
      dep: '13:15',
      dur: directDuration + 10,
      stops: 0,
      stopAirports: [],
      usdBase: baseUsd + 78,
      taxRatio: 0.15,
      plainFareLabel: 'Easy fare with checked bag & free changes',
      plainReliabilityLine: 'Midday direct flight with full baggage and meal included.',
      whyThisOption:
        'Easiest all-in choice: relaxed midday departure, checked suitcase included, meal included, and free changes anytime before travel.',
      bagLabel: '1 checked suitcase + 1 carry-on included',
      checkedBagIncluded: true,
      mealsLabel: 'Full meal and hot drinks included',
      changesLabel: 'Free changes & simple refund credit',
      freeChanges: true,
      seatsLeftLabel: 'Plenty of seats',
    },
    {
      idSuffix: 'one-stop-budget',
      airline: al3,
      flightNum: `${al3.code}${730 + (seed % 50)}`,
      dep: '11:05',
      dur: directDuration + 145,
      stops: 1,
      stopAirports: [stopHub],
      connectionMinutes: 45,
      usdBase: Math.round(baseUsd * 0.68),
      taxRatio: 0.2,
      plainFareLabel: 'Cheapest fare, 1 short stop',
      plainReliabilityLine: `Cheaper, but only 45 minutes to connect in ${stopHub}.`,
      whyThisOption:
        'Lowest overall price with one quick stop, though a 45-minute connection leaves little buffer if the first plane runs late.',
      bagLabel: '1 carry-on bag included, checked bag extra',
      checkedBagIncluded: false,
      mealsLabel: 'Buy food onboard',
      changesLabel: 'Fee to change dates',
      freeChanges: false,
      seatsLeftLabel: '4 seats left at this price',
    },
    {
      idSuffix: 'evening-calm',
      airline: al0,
      flightNum: `${al0.code}${580 + (seed % 40)}`,
      dep: '16:20',
      dur: directDuration + 5,
      stops: 0,
      stopAirports: [],
      usdBase: baseUsd + 52,
      taxRatio: 0.16,
      plainFareLabel: 'Standard afternoon fare with carry-on bag',
      plainReliabilityLine: 'Direct afternoon flight — unhurried airport check-in.',
      whyThisOption:
        'Gives you a calm daytime trip to the airport without rushing, with a carry-on bag included.',
      bagLabel: '1 carry-on bag + personal item included',
      checkedBagIncluded: false,
      mealsLabel: directDuration > 240 ? 'Dinner & drinks included' : 'Free snack and tea or coffee',
      changesLabel: 'Free date change if plans shift',
      freeChanges: true,
      seatsLeftLabel: 'Plenty of seats',
    },
  ];

  return templates.map((tpl) => {
    const baseFarePerPerson = roundMoney(tpl.usdBase);
    const taxesAndFeesPerPerson = Math.max(
      currency === 'INR' ? 450 : 14,
      Math.round(baseFarePerPerson * tpl.taxRatio)
    );
    const totalPerPerson = baseFarePerPerson + taxesAndFeesPerPerson;
    const totalForAllTravelers = totalPerPerson * travelers;
    const arrivalTime = addMinutesClock(tpl.dep, tpl.dur);

    const calmScore = computeBookingCalmScore({
      stops: tpl.stops,
      connectionMinutes: tpl.connectionMinutes,
      durationMinutes: tpl.dur,
      directBaselineMinutes: directDuration,
      departureTime: tpl.dep,
      arrivalTime,
      freeChanges: tpl.freeChanges,
    });

    return {
      id: `offer-${origin.iata}-${destination.iata}-${date}-${tpl.idSuffix}`,
      airline: tpl.airline.name,
      airlineCode: tpl.airline.code,
      flightNumber: tpl.flightNum,
      origin,
      destination,
      date,
      departureTime: tpl.dep,
      arrivalTime,
      durationMinutes: tpl.dur,
      stops: tpl.stops,
      stopAirports: tpl.stopAirports,
      connectionMinutes: tpl.connectionMinutes,
      plainFareLabel: tpl.plainFareLabel,
      plainReliabilityLine: tpl.plainReliabilityLine,
      whyThisOption: tpl.whyThisOption,
      calmScore,
      onTimeDataAvailable: false,
      currency,
      baseFarePerPerson,
      taxesAndFeesPerPerson,
      checkedBagFeePerPerson: tpl.checkedBagIncluded ? 0 : checkedBagFee,
      totalPerPerson,
      totalForAllTravelers,
      travelers,
      included: {
        bagLabel: tpl.bagLabel,
        checkedBagIncluded: tpl.checkedBagIncluded,
        mealsLabel: tpl.mealsLabel,
        changesLabel: tpl.changesLabel,
        freeChanges: tpl.freeChanges,
      },
      seatsLeftLabel: tpl.seatsLeftLabel,
      externalBookingUrl: buildPrefilledBookingUrl({
        originIata: origin.iata,
        destinationIata: destination.iata,
        date,
        travelers,
        airlineName: tpl.airline.name,
      }),
      providerMode: 'mock',
    };
  });
}

export function getMockBookingOffer(params: {
  offerId: string;
  fallbackOffer?: BookingFlightOffer;
  expectedTotalAmount?: number;
  simulateScenario?: 'normal' | 'expired' | 'price_changed' | 'failed';
}): GetOfferResult {
  const checkedAt = new Date().toISOString();

  if (params.simulateScenario === 'expired') {
    return {
      status: 'expired',
      offer: null,
      message: 'That airline fare expired while you were reviewing details.',
      checkedAt,
    };
  }

  let offer = params.fallbackOffer;
  if (!offer) {
    const parts = params.offerId.split('-');
    if (parts.length >= 6 && parts[0] === 'offer') {
      const originIata = parts[1];
      const destinationIata = parts[2];
      const date = `${parts[3]}-${parts[4]}-${parts[5]}`;
      const generated = generateMockBookingOffers({
        originIata,
        destinationIata,
        date,
        travelers: 1,
      });
      offer = generated.find((o) => o.id === params.offerId) || generated[0];
    }
  }

  if (!offer) {
    return {
      status: 'expired',
      offer: null,
      message: 'We could not find that fare anymore. Let us search again.',
      checkedAt,
    };
  }

  if (params.simulateScenario === 'price_changed') {
    const deltaPerPerson = offer.currency === 'INR' ? 450 : 24;
    const updatedOffer: BookingFlightOffer = {
      ...offer,
      baseFarePerPerson: offer.baseFarePerPerson + deltaPerPerson,
      totalPerPerson: offer.totalPerPerson + deltaPerPerson,
      totalForAllTravelers: offer.totalForAllTravelers + deltaPerPerson * offer.travelers,
    };
    return {
      status: 'price_changed',
      offer: updatedOffer,
      previousTotal: offer.totalForAllTravelers,
      updatedTotal: updatedOffer.totalForAllTravelers,
      message: 'The airline updated this flight price just now.',
      checkedAt,
    };
  }

  if (
    typeof params.expectedTotalAmount === 'number' &&
    Math.abs(offer.totalForAllTravelers - params.expectedTotalAmount) >= 1
  ) {
    return {
      status: 'price_changed',
      offer,
      previousTotal: params.expectedTotalAmount,
      updatedTotal: offer.totalForAllTravelers,
      message: 'The airline updated this flight price.',
      checkedAt,
    };
  }

  return {
    status: 'available',
    offer,
    checkedAt,
  };
}

export function createMockBookingConfirmation(
  req: BookingConfirmRequest,
  dataMode: BookingDataMode = 'mock'
): BookingConfirmation {
  if (req.simulateScenario === 'expired') {
    throw new BookingProviderError(
      'OFFER_EXPIRED',
      'That fare just expired. We will search for fresh flights for you now.',
      { httpStatus: 410 }
    );
  }

  if (req.simulateScenario === 'failed') {
    throw new BookingProviderError(
      'BOOKING_FAILED',
      'The airline booking system did not respond in time. Please try again.',
      { httpStatus: 502 }
    );
  }

  const travelers = Math.min(9, Math.max(1, Math.round(req.travelers || 1)));
  let activeOffer = req.offer;

  if (req.simulateScenario === 'price_changed' && !req.confirmNewPrice) {
    const bump = req.offer.currency === 'INR' ? 450 : 24;
    const bagFee =
      req.addCheckedBag && !req.offer.included.checkedBagIncluded
        ? req.offer.checkedBagFeePerPerson * travelers
        : 0;
    const prevTotal = req.offer.totalForAllTravelers + bagFee;
    const updatedOffer: BookingFlightOffer = {
      ...req.offer,
      baseFarePerPerson: req.offer.baseFarePerPerson + bump,
      totalPerPerson: req.offer.totalPerPerson + bump,
      totalForAllTravelers: req.offer.totalForAllTravelers + bump * travelers,
    };
    const nextTotal = updatedOffer.totalForAllTravelers + bagFee;
    throw new BookingProviderError(
      'PRICE_CHANGED',
      'The airline changed the fare slightly before finishing. Confirm the new total to continue.',
      {
        httpStatus: 409,
        previousTotal: prevTotal,
        updatedTotal: nextTotal,
        updatedOffer,
      }
    );
  }

  if (
    req.simulateScenario === 'price_changed' &&
    req.confirmNewPrice &&
    typeof req.expectedTotalAmount === 'number'
  ) {
    // Keep any already updated offer passed by caller
    activeOffer = req.offer;
  }

  const baseFareTotal = activeOffer.baseFarePerPerson * travelers;
  const taxesAndFeesTotal = activeOffer.taxesAndFeesPerPerson * travelers;
  const bagFeeTotal =
    req.addCheckedBag && !activeOffer.included.checkedBagIncluded
      ? activeOffer.checkedBagFeePerPerson * travelers
      : 0;
  const totalPaid = baseFareTotal + taxesAndFeesTotal + bagFeeTotal;

  // Friendly 6-character booking code
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seed = hashSeed(
    `${activeOffer.flightNumber}-${activeOffer.date}-${req.traveler.email || req.traveler.fullName}-${Date.now()}`
  );
  let code = 'FC';
  let cur = seed + 137;
  for (let i = 0; i < 4; i++) {
    code += alphabet[cur % alphabet.length];
    cur = Math.floor(cur / alphabet.length) + 17 * (i + 1);
  }

  const bagText = activeOffer.included.checkedBagIncluded
    ? activeOffer.included.bagLabel
    : req.addCheckedBag
      ? `${activeOffer.included.bagLabel} + 1 checked bag added`
      : activeOffer.included.bagLabel;

  const nowIso = new Date().toISOString();
  const orderId = `ord-mock-${Date.now()}-${code}`;

  mockOrderStore.set(orderId, {
    orderId,
    confirmationCode: code,
    provider: 'mock',
    mode: dataMode,
    status: 'confirmed',
    isTestOrder: true,
    flightNumber: activeOffer.flightNumber,
    airline: activeOffer.airline,
    originIata: activeOffer.origin.iata,
    destinationIata: activeOffer.destination.iata,
    date: activeOffer.date,
    departureTime: activeOffer.departureTime,
    arrivalTime: activeOffer.arrivalTime,
    totalAmount: totalPaid,
    currency: activeOffer.currency,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return {
    orderId,
    provider: 'mock',
    mode: dataMode,
    confirmationCode: code,
    offer: activeOffer,
    traveler: req.traveler,
    bookingSummary: {
      orderId,
      provider: 'mock',
      mode: dataMode,
      confirmationCode: code,
      currency: activeOffer.currency,
      baseFareTotal,
      taxesAndFeesTotal,
      bagFeeTotal,
      totalPaid,
      plainFareLabel: activeOffer.plainFareLabel,
      includedSummary: `${bagText} · ${activeOffer.included.mealsLabel} · ${activeOffer.included.changesLabel}`,
      seatPreference: req.traveler.seatPreference,
      mealPreference: req.traveler.mealPreference,
      isTestBooking: true,
      bookedAt: nowIso,
      externalBookingUrl: activeOffer.externalBookingUrl,
    },
  };
}

export function getMockOrderRecord(orderId: string): BookingOrderRecord | null {
  return mockOrderStore.get(orderId) || null;
}

