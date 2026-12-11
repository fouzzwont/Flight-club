import { describe, expect, it } from 'vitest';
import { findAirportByIata } from '../../data/airports';
import { MockPlacesProvider } from '../../services/providers/mockPlacesProvider';
import {
  buildItineraryStops,
  buildTwoHourShortcutPlan,
  computeDeadTimeMinutes,
  computeUsableWindow,
  getPlaceOpenStatus,
  getTimeOfDaySegment,
  isPlaceOpenDuringWindow,
  priceLevelToNumber,
} from '../killingTimeCalculator';
import {
  createSharedPlanSnapshot,
  decodeSharedPlan,
  encodeSharedPlan,
} from '../sharedPlanCodec';
import { Bout, KillingTimePlan, PlaceCandidate } from '../../types/flightClub';

const LHR = findAirportByIata('LHR')!;
const JFK = findAirportByIata('JFK')!;
const ORD = findAirportByIata('ORD')!;
const SFO = findAirportByIata('SFO')!;

function makeBout(overrides: Partial<Bout> = {}): Bout {
  return {
    id: 'bout-test',
    airline: 'British Airways',
    airlineCode: 'BA',
    flightNumber: 'BA177',
    date: '2026-06-15',
    scheduledDeparture: '10:00',
    scheduledArrival: '13:00',
    origin: LHR,
    destination: JFK,
    bookingReference: 'XYZ123',
    cabinClass: 'Economy',
    passengers: 1,
    passengerName: 'Test Member',
    passengerEmail: 'member@example.com',
    status: 'delayed',
    delayMinutes: 120,
    reason: 'technical',
    checklistState: {},
    gamePlan: null,
    claim: {
      status: 'Draft',
      letterSubject: '',
      letterBody: '',
      submittedDate: '',
      followUpDeadline: '2026-07-06',
      notes: '',
      history: [],
    },
    receipts: [],
    createdAt: '2026-06-15T08:00:00Z',
    updatedAt: '2026-06-15T08:00:00Z',
    ...overrides,
  };
}

describe('killingTimeCalculator', () => {
  it('blocks leaving airport when disruption is under 3 hours (180 mins)', () => {
    const res = computeUsableWindow({
      airportIata: 'ORD',
      deadTimeMinutes: 150,
      currentTimeHHMM: '10:00',
      departureTimeHHMM: '12:30',
      isInternational: false,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 90,
    });

    expect(res.deadTimeQualified).toBe(false);
    expect(res.canLeaveAirport).toBe(false);
    expect(res.reasonIfStayInside).toContain('3 hours');
  });

  it('flags tight international windows when buffers leave under 35 minutes', () => {
    const res = computeUsableWindow({
      airportIata: 'LHR',
      deadTimeMinutes: 240, // 4h international delay
      currentTimeHHMM: '10:00',
      departureTimeHHMM: '14:00',
      isInternational: true,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 150, // 2.5h buffer -> total buffer = 240
    });

    expect(res.deadTimeQualified).toBe(true);
    expect(res.usableMinutes).toBe(0);
    expect(res.canLeaveAirport).toBe(false);
    expect(res.needsTransitVisaCheck).toBe(true);
  });

  it('computes Quick Escape, Half-Day Wander, and Full Day Out tiers with accurate cutoffs', () => {
    const quick = computeUsableWindow({
      airportIata: 'ORD',
      deadTimeMinutes: 270, // 4.5h domestic
      currentTimeHHMM: '10:00',
      departureTimeHHMM: '14:30',
      isInternational: false,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 90, // total buffer = 180 -> 90m usable
    });
    expect(quick.canLeaveAirport).toBe(true);
    expect(quick.usableMinutes).toBe(90);
    expect(quick.recommendedTier).toBe('quick_escape');
    expect(quick.airportExitHHMM).toBe('10:45');
    expect(quick.backAtAirportByHHMM).toBe('12:15');
    expect(quick.backAtGateByHHMM).toBe('14:00');

    const halfDay = computeUsableWindow({
      airportIata: 'LHR',
      deadTimeMinutes: 480, // 8h international
      currentTimeHHMM: '09:00',
      departureTimeHHMM: '17:00',
      isInternational: true,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 150, // total buffer = 240 -> 240m usable
    });
    expect(halfDay.usableMinutes).toBe(240);
    expect(halfDay.recommendedTier).toBe('half_day');
    expect(halfDay.backAtAirportByHHMM).toBe('13:45');

    const fullDay = computeUsableWindow({
      airportIata: 'CDG',
      deadTimeMinutes: 720,
      currentTimeHHMM: '08:00',
      departureTimeHHMM: '20:00',
      isInternational: true,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 150,
      overnight: true,
    });
    expect(fullDay.recommendedTier).toBe('full_day');
  });

  it('validates opening hours including closed days and overnight midnight wrap', () => {
    const dayCafe: Pick<PlaceCandidate, 'open24h' | 'periods'> = {
      open24h: false,
      periods: [
        // Monday (1) 08:00 - 17:00
        {
          openDay: 1,
          openHour: 8,
          openMinute: 0,
          closeDay: 1,
          closeHour: 17,
          closeMinute: 0,
        },
      ],
    };

    expect(isPlaceOpenDuringWindow(dayCafe, 1, 10 * 60, 11 * 60)).toBe(true);
    expect(isPlaceOpenDuringWindow(dayCafe, 1, 16 * 60 + 30, 17 * 60 + 30)).toBe(
      false
    );
    expect(isPlaceOpenDuringWindow(dayCafe, 2, 10 * 60, 11 * 60)).toBe(false);

    const lateNightPlace: Pick<PlaceCandidate, 'open24h' | 'periods'> = {
      open24h: false,
      periods: [
        // Friday (5) 18:00 -> Saturday (6) 03:00
        {
          openDay: 5,
          openHour: 18,
          openMinute: 0,
          closeDay: 6,
          closeHour: 3,
          closeMinute: 0,
        },
      ],
    };

    // 23:30 Friday to 01:30 Saturday (25.5 * 60)
    expect(
      isPlaceOpenDuringWindow(lateNightPlace, 5, 23 * 60 + 30, 25 * 60 + 30)
    ).toBe(true);
    expect(
      isPlaceOpenDuringWindow(lateNightPlace, 5, 26 * 60, 27 * 60 + 30)
    ).toBe(false);
  });

  it('computes open_now, closing_soon (within 60m), closed, and check_hours badges accurately', () => {
    const cafe: Pick<PlaceCandidate, 'open24h' | 'periods'> = {
      open24h: false,
      periods: [
        {
          openDay: 2,
          openHour: 9,
          openMinute: 0,
          closeDay: 2,
          closeHour: 17,
          closeMinute: 0,
        },
      ],
    };

    expect(getPlaceOpenStatus(cafe, 2, 12 * 60).code).toBe('open_now');
    expect(getPlaceOpenStatus(cafe, 2, 16 * 60 + 15).code).toBe('closing_soon');
    expect(getPlaceOpenStatus(cafe, 2, 17 * 60 + 30).code).toBe('closed');
    expect(getPlaceOpenStatus({ open24h: false, periods: [] }, 2, 12 * 60).code).toBe(
      'check_hours'
    );
  });

  it('assigns morning, afternoon, and evening day-strip segments', () => {
    expect(getTimeOfDaySegment('08:30')).toBe('morning');
    expect(getTimeOfDaySegment('13:15')).toBe('afternoon');
    expect(getTimeOfDaySegment('18:45')).toBe('evening');
  });

  it('detects after-dark windows and calculates overnight canceled dead time', () => {
    const canceledLate = makeBout({
      status: 'canceled',
      scheduledDeparture: '20:30',
      newDeparture: '08:30',
      delayMinutes: 720,
      origin: ORD,
      destination: SFO,
    });
    const dead = computeDeadTimeMinutes(canceledLate);
    expect(dead.deadTimeMinutes).toBe(720);
    expect(dead.overnight).toBe(true);

    const win = computeUsableWindow({
      airportIata: 'ORD',
      deadTimeMinutes: dead.deadTimeMinutes,
      currentTimeHHMM: dead.currentTimeHHMM,
      departureTimeHHMM: dead.departureTimeHHMM,
      isInternational: false,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 90,
      overnight: dead.overnight,
    });
    expect(win.isAfterDark).toBe(true);
    expect(win.recommendedTier).toBe('full_day');
  });

  it('builds 2-5 ordered stops within usable window and respects filters, budget slider, mood, and skips', async () => {
    const provider = new MockPlacesProvider();
    const places = await provider.searchPlaces({ airport: LHR });
    const matrix = await provider.getTravelMatrix({
      origins: [
        { id: LHR.iata, lat: LHR.lat, lon: LHR.lon },
        ...places.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon })),
      ],
      destinations: [
        { id: LHR.iata, lat: LHR.lat, lon: LHR.lon },
        ...places.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon })),
      ],
      mode: 'TRANSIT',
    });

    const win = computeUsableWindow({
      airportIata: 'LHR',
      deadTimeMinutes: 540, // 9h
      currentTimeHHMM: '09:00',
      departureTimeHHMM: '18:00',
      isInternational: true,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 150, // 300m usable -> half_day
    });

    const skippedId = places[0].id;
    const built = buildItineraryStops({
      airport: LHR,
      places,
      travelMatrix: matrix,
      window: win,
      tier: 'half_day',
      filters: ['food-first', 'vegetarian', 'low-walking'],
      mood: 'hungry',
      budgetMaxLevel: 1,
      excludedPlaceIds: [skippedId],
      dayOfWeek: 3, // Wednesday
      currentTimeHHMM: '09:00',
      exitMinutes: 45,
    });

    expect(built.stops.length).toBeGreaterThanOrEqual(2);
    expect(built.stops.length).toBeLessThanOrEqual(5);
    expect(built.stops.every((s) => s.place.id !== skippedId)).toBe(true);
    expect(
      built.stops.every((s) => priceLevelToNumber(s.place.priceLevel) <= 1)
    ).toBe(true);
    const lastStop = built.stops[built.stops.length - 1];
    expect(lastStop.travelBackToAirportMinutes).toBeGreaterThan(0);

    // 2-hour shortcut plan builds 1 thing to see + 1 meal + fastest way back
    const shortcut = buildTwoHourShortcutPlan({
      airport: LHR,
      places,
      travelMatrix: matrix,
      window: win,
      dayOfWeek: 3,
      currentTimeHHMM: '09:00',
      exitMinutes: 45,
      budgetMaxLevel: 2,
    });
    expect(shortcut.seeStop).not.toBeNull();
    expect(shortcut.mealStop).not.toBeNull();
    expect(shortcut.totalMinutesOutside).toBeLessThanOrEqual(120);
    expect(shortcut.fastestReturnNote).toContain('LHR');
  });

  it('encodes and decodes read-only shared plan URL payloads including UTF-8 characters', async () => {
    const provider = new MockPlacesProvider();
    const places = await provider.searchPlaces({ airport: LHR });
    const matrix = await provider.getTravelMatrix({
      origins: [
        { id: LHR.iata, lat: LHR.lat, lon: LHR.lon },
        ...places.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon })),
      ],
      destinations: [
        { id: LHR.iata, lat: LHR.lat, lon: LHR.lon },
        ...places.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon })),
      ],
      mode: 'TRANSIT',
    });

    const win = computeUsableWindow({
      airportIata: 'LHR',
      deadTimeMinutes: 480,
      currentTimeHHMM: '09:00',
      departureTimeHHMM: '17:00',
      isInternational: true,
      exitMinutes: 45,
      reEntryMinutes: 45,
      checkInSecurityMinutes: 150,
    });
    const built = buildItineraryStops({
      airport: LHR,
      places,
      travelMatrix: matrix,
      window: win,
      tier: 'half_day',
      filters: [],
      dayOfWeek: 1,
      currentTimeHHMM: '09:00',
      exitMinutes: 45,
    });
    built.stops[0].place.name = 'Café René — Windsor';

    const bout = makeBout();
    const plan: KillingTimePlan = {
      id: 'kt-test-1',
      boutId: bout.id,
      airport: LHR,
      tier: 'half_day',
      filters: [],
      mood: 'curious',
      budgetMaxLevel: 3,
      config: {
        airportIata: 'LHR',
        deadTimeMinutes: 480,
        currentTimeHHMM: '09:00',
        departureTimeHHMM: '17:00',
        isInternational: true,
        exitMinutes: 45,
        reEntryMinutes: 45,
        checkInSecurityMinutes: 150,
      },
      window: win,
      stops: built.stops,
      excludedPlaceIds: [],
      stopRatings: {},
      photoDiary: {},
      orderRationale: 'Ordered by close proximity.',
      source: 'mock',
      generatedAt: '2026-06-15T09:00:00Z',
      aiEnriched: false,
      visaAcknowledged: false,
    };

    const snapshot = createSharedPlanSnapshot(bout, plan);
    const encoded = encodeSharedPlan(snapshot);
    const decoded = decodeSharedPlan(encoded);

    expect(decoded).not.toBeNull();
    expect(decoded!.airportIata).toBe('LHR');
    expect(decoded!.backAtAirportByHHMM).toBe(win.backAtAirportByHHMM);
    expect(decoded!.stops[0].name).toBe('Café René — Windsor');
    expect(decodeSharedPlan('not-valid-base64!!!')).toBeNull();
  });
});

