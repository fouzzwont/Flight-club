import {
  Airport,
  Bout,
  BudgetMaxLevel,
  ItineraryStop,
  KillingTimeFilter,
  KillingTimeTier,
  KillingTimeWindowConfig,
  MoodEnergyOption,
  OpenStatusCode,
  OpeningPeriod,
  PlaceCandidate,
  PriceLevelTag,
  TimeOfDaySegment,
  TravelEstimate,
  UsableWindowResult,
} from '../types/flightClub';
import { haversineKm } from '../services/providers/mockPlacesProvider';
import { formatPlainDuration } from './dateFormat';

const WEEK_MINUTES = 7 * 24 * 60;
const DAY_MINUTES = 24 * 60;

export function parseHHMMToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!match) return 0;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return h * 60 + m;
}

export function minutesToHHMM(totalMinutes: number): string {
  const normalized =
    ((Math.round(totalMinutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const hh = Math.floor(normalized / 60)
    .toString()
    .padStart(2, '0');
  const mm = (normalized % 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDurationCompact(minutes: number): string {
  return formatPlainDuration(minutes);
}

export function getTimeOfDaySegment(hhmm: string): TimeOfDaySegment {
  const mins = parseHHMMToMinutes(hhmm);
  if (mins < 12 * 60) return 'morning';
  if (mins < 17 * 60) return 'afternoon';
  return 'evening';
}

export function isBoutInternational(origin: Airport, destination: Airport): boolean {
  return (
    origin.country.trim().toLowerCase() !==
    destination.country.trim().toLowerCase()
  );
}

export function getDefaultStuckAirport(bout: Bout): Airport {
  return bout.origin;
}

export function computeDeadTimeMinutes(bout: Bout): {
  deadTimeMinutes: number;
  currentTimeHHMM: string;
  departureTimeHHMM: string;
  overnight: boolean;
} {
  const schedDep = bout.scheduledDeparture || '09:00';
  const currentTimeHHMM = schedDep;

  if (bout.status === 'canceled') {
    if (bout.newDeparture && bout.newDeparture !== schedDep) {
      const s = parseHHMMToMinutes(schedDep);
      const n = parseHHMMToMinutes(bout.newDeparture);
      const diff = n >= s ? n - s : n + DAY_MINUTES - s;
      if (diff >= 180) {
        return {
          deadTimeMinutes: diff,
          currentTimeHHMM,
          departureTimeHHMM: bout.newDeparture,
          overnight: n < s || diff >= 480,
        };
      }
    }
    return {
      deadTimeMinutes: 540,
      currentTimeHHMM,
      departureTimeHHMM: minutesToHHMM(parseHHMMToMinutes(schedDep) + 540),
      overnight: true,
    };
  }

  const delay = Math.max(0, bout.delayMinutes || 0);
  const effectiveDelay = bout.missedConnection && delay < 180 ? 240 : delay;
  const departureTimeHHMM =
    bout.newDeparture && effectiveDelay > 0
      ? bout.newDeparture
      : minutesToHHMM(parseHHMMToMinutes(schedDep) + effectiveDelay);

  const s = parseHHMMToMinutes(schedDep);
  const d = parseHHMMToMinutes(departureTimeHHMM);
  const overnight = effectiveDelay >= 480 || (effectiveDelay > 0 && d < s);

  return {
    deadTimeMinutes: effectiveDelay,
    currentTimeHHMM,
    departureTimeHHMM,
    overnight,
  };
}

export function computeUsableWindow(
  config: KillingTimeWindowConfig
): UsableWindowResult {
  const deadTimeMinutes = Math.max(0, Math.round(config.deadTimeMinutes));
  const exitMinutes = Math.max(0, Math.round(config.exitMinutes));
  const reEntryMinutes = Math.max(0, Math.round(config.reEntryMinutes));
  const checkInSecurityMinutes = Math.max(
    0,
    Math.round(config.checkInSecurityMinutes)
  );

  const totalBufferMinutes =
    exitMinutes + reEntryMinutes + checkInSecurityMinutes;
  const usableMinutes = Math.max(0, deadTimeMinutes - totalBufferMinutes);

  const currentMin = parseHHMMToMinutes(config.currentTimeHHMM);
  const airportExitMin = currentMin + exitMinutes;
  const departureMin = currentMin + deadTimeMinutes;
  const backAtAirportByMin = departureMin - reEntryMinutes - checkInSecurityMinutes;
  const backAtGateByMin = departureMin - 30;

  const deadTimeQualified = deadTimeMinutes >= 180;
  const canLeaveAirport = deadTimeQualified && usableMinutes >= 35;

  let recommendedTier: KillingTimeTier = 'quick_escape';
  if (config.overnight || usableMinutes >= 360) {
    recommendedTier = 'full_day';
  } else if (usableMinutes >= 180) {
    recommendedTier = 'half_day';
  }

  let isAfterDark = false;
  if (canLeaveAirport) {
    for (
      let t = airportExitMin;
      t <= backAtAirportByMin;
      t += 30
    ) {
      const mod = ((t % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
      if (mod >= 19 * 60 || mod < 6 * 60) {
        isAfterDark = true;
        break;
      }
    }
  }

  let reasonIfStayInside: string | undefined;
  if (!deadTimeQualified) {
    reasonIfStayInside =
      'Less than 3 hours of disruption time before departure.';
  } else if (!canLeaveAirport) {
    reasonIfStayInside =
      'After subtracting exit, re-entry, and check-in/security buffers, remaining usable time is under 35 minutes.';
  }

  return {
    deadTimeQualified,
    canLeaveAirport,
    deadTimeMinutes,
    totalBufferMinutes,
    usableMinutes,
    airportExitHHMM: minutesToHHMM(airportExitMin),
    backAtAirportByHHMM: minutesToHHMM(backAtAirportByMin),
    backAtGateByHHMM: minutesToHHMM(backAtGateByMin),
    recommendedTier,
    isAfterDark,
    needsTransitVisaCheck: config.isInternational,
    reasonIfStayInside,
  };
}

function periodToWeekRanges(period: OpeningPeriod): Array<[number, number]> {
  const start =
    period.openDay * DAY_MINUTES + period.openHour * 60 + period.openMinute;
  let end =
    period.closeDay * DAY_MINUTES + period.closeHour * 60 + period.closeMinute;

  if (end <= start) {
    end += WEEK_MINUTES;
  }

  if (end <= WEEK_MINUTES) {
    return [[start, end]];
  }
  return [
    [start, WEEK_MINUTES],
    [0, end - WEEK_MINUTES],
  ];
}

function buildMergedOpenIntervals(periods: OpeningPeriod[]): Array<[number, number]> {
  const intervals: Array<[number, number]> = [];
  for (const p of periods) {
    intervals.push(...periodToWeekRanges(p));
    for (const [s, e] of periodToWeekRanges(p)) {
      intervals.push([s + WEEK_MINUTES, e + WEEK_MINUTES]);
    }
  }
  intervals.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of intervals) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1]) {
      last[1] = Math.max(last[1], e);
    } else {
      merged.push([s, e]);
    }
  }
  return merged;
}

export function isPlaceOpenDuringWindow(
  place: Pick<PlaceCandidate, 'open24h' | 'periods'>,
  dayOfWeek: number,
  startOffsetMin: number,
  endOffsetMin: number
): boolean {
  if (place.open24h) return true;
  if (!place.periods || place.periods.length === 0) {
    return true;
  }

  const normalizedDay = ((dayOfWeek % 7) + 7) % 7;
  const reqStart = normalizedDay * DAY_MINUTES + startOffsetMin;
  const reqEnd = normalizedDay * DAY_MINUTES + endOffsetMin;

  const merged = buildMergedOpenIntervals(place.periods);
  return merged.some(([s, e]) => reqStart >= s && reqEnd <= e);
}

export function getPlaceOpenStatus(
  place: Pick<PlaceCandidate, 'open24h' | 'periods'>,
  dayOfWeek: number,
  checkOffsetMin: number
): { code: OpenStatusCode; label: string } {
  if (place.open24h) {
    return { code: 'open_now', label: 'Open now' };
  }
  if (!place.periods || place.periods.length === 0) {
    return { code: 'check_hours', label: 'Check hours' };
  }

  const normalizedDay = ((dayOfWeek % 7) + 7) % 7;
  const t = normalizedDay * DAY_MINUTES + checkOffsetMin;
  const merged = buildMergedOpenIntervals(place.periods);

  const active = merged.find(([s, e]) => t >= s && t < e);
  if (!active) {
    return { code: 'closed', label: 'Closed' };
  }

  const minutesUntilClose = active[1] - t;
  if (minutesUntilClose <= 60) {
    return { code: 'closing_soon', label: 'Closing soon' };
  }
  return { code: 'open_now', label: 'Open now' };
}

export function priceLevelToNumber(price: PriceLevelTag): BudgetMaxLevel {
  switch (price) {
    case 'FREE':
      return 0;
    case 'INEXPENSIVE':
      return 1;
    case 'MODERATE':
      return 2;
    case 'EXPENSIVE':
      return 3;
  }
}

export function priceLevelToLabel(price: PriceLevelTag): string {
  switch (price) {
    case 'FREE':
      return 'Free';
    case 'INEXPENSIVE':
      return '$ Inexpensive';
    case 'MODERATE':
      return '$$ Moderate';
    case 'EXPENSIVE':
      return '$$$ Expensive';
  }
}

function estimateDirectTravel(
  origin: { id: string; lat: number; lon: number },
  dest: { id: string; lat: number; lon: number },
  matrixLookup: Record<string, TravelEstimate>
): { minutes: number; km: number } {
  const key = `${origin.id}->${dest.id}`;
  const hit = matrixLookup[key];
  if (hit) {
    return { minutes: hit.durationMinutes, km: hit.distanceKm };
  }
  const straightKm = haversineKm(origin.lat, origin.lon, dest.lat, dest.lon);
  const roadKm = Math.max(0.4, Number((straightKm * 1.25).toFixed(1)));
  const minutes = Math.max(5, Math.round((roadKm / 30) * 60 + 4));
  return { minutes, km: roadKm };
}

function matchesDietaryAndComfort(
  place: PlaceCandidate,
  filters: KillingTimeFilter[],
  budgetMaxLevel: BudgetMaxLevel
): boolean {
  if (priceLevelToNumber(place.priceLevel) > budgetMaxLevel) {
    return false;
  }
  if (filters.includes('wheelchair-accessible') && !place.wheelchairAccessible) {
    return false;
  }
  if (filters.includes('step-free-access') && !(place.stepFreeAccess ?? place.wheelchairAccessible)) {
    return false;
  }
  if (filters.includes('low-walking') && place.lowWalking === false) {
    return false;
  }
  if (filters.includes('seating-available') && place.seatingAvailable === false) {
    return false;
  }
  if (filters.includes('restrooms-nearby') && place.restroomsNearby === false) {
    return false;
  }
  if (filters.includes('family-friendly') && !place.goodForChildren) {
    return false;
  }
  if (
    filters.includes('budget') &&
    place.priceLevel !== 'FREE' &&
    place.priceLevel !== 'INEXPENSIVE'
  ) {
    return false;
  }

  const isFoodSpot =
    place.primaryCategory === 'food' || place.primaryCategory === 'market';
  if (isFoodSpot) {
    if (filters.includes('vegetarian') && place.vegetarian === false) return false;
    if (filters.includes('vegan') && place.vegan === false) return false;
    if (filters.includes('jain') && place.jain === false) return false;
    if (filters.includes('halal') && place.halal === false) return false;
    if (filters.includes('mild-spice') && place.mildSpice === false) return false;
  } else {
    // If any strict dietary filter was selected alone and this place has explicit false, exclude it only if food filter is active
    if (filters.includes('jain') && place.jain === false && filters.includes('food-first')) {
      return false;
    }
  }

  return true;
}

function matchesFilters(
  place: PlaceCandidate,
  filters: KillingTimeFilter[],
  budgetMaxLevel: BudgetMaxLevel = 3
): boolean {
  if (!matchesDietaryAndComfort(place, filters, budgetMaxLevel)) {
    return false;
  }

  const categoryFilters = filters.filter(
    (f) => f === 'food-first' || f === 'outdoors' || f === 'culture'
  );
  if (categoryFilters.length === 0) return true;

  return categoryFilters.some((f) => {
    if (f === 'food-first') {
      return place.primaryCategory === 'food' || place.primaryCategory === 'market';
    }
    if (f === 'outdoors') {
      return (
        place.primaryCategory === 'park' ||
        place.primaryCategory === 'viewpoint'
      );
    }
    if (f === 'culture') {
      return (
        place.primaryCategory === 'museum' ||
        place.primaryCategory === 'neighborhood' ||
        place.primaryCategory === 'market'
      );
    }
    return true;
  });
}

function scorePlace(
  place: PlaceCandidate,
  filters: KillingTimeFilter[],
  travelFromAirportMinutes: number,
  mood?: MoodEnergyOption | null
): number {
  let score = place.rating * 10 - travelFromAirportMinutes * 0.35;
  if (
    filters.includes('food-first') &&
    (place.primaryCategory === 'food' || place.primaryCategory === 'market')
  ) {
    score += 18;
  }
  if (
    filters.includes('outdoors') &&
    (place.primaryCategory === 'park' || place.primaryCategory === 'viewpoint')
  ) {
    score += 14;
  }
  if (
    filters.includes('culture') &&
    (place.primaryCategory === 'museum' ||
      place.primaryCategory === 'neighborhood')
  ) {
    score += 14;
  }
  if (
    filters.includes('budget') &&
    (place.priceLevel === 'FREE' || place.priceLevel === 'INEXPENSIVE')
  ) {
    score += 10;
  }

  // Dietary boost for food spots that explicitly support user dietary picks
  const isFoodSpot =
    place.primaryCategory === 'food' || place.primaryCategory === 'market';
  if (isFoodSpot) {
    if (filters.includes('vegetarian') && place.vegetarian) score += 12;
    if (filters.includes('vegan') && place.vegan) score += 12;
    if (filters.includes('jain') && place.jain) score += 14;
    if (filters.includes('halal') && place.halal) score += 12;
    if (filters.includes('mild-spice') && place.mildSpice) score += 10;
  }

  if (filters.includes('low-walking') && place.lowWalking) score += 8;
  if (filters.includes('seating-available') && place.seatingAvailable) score += 8;
  if (filters.includes('step-free-access') && (place.stepFreeAccess ?? place.wheelchairAccessible)) {
    score += 8;
  }
  if (filters.includes('restrooms-nearby') && place.restroomsNearby) score += 6;

  // Mood & energy ranking
  if (mood === 'tired') {
    if (place.lowWalking) score += 15;
    if (place.seatingAvailable) score += 12;
    score -= travelFromAirportMinutes * 0.25;
  } else if (mood === 'hungry') {
    if (place.primaryCategory === 'food' || place.primaryCategory === 'market') {
      score += 22;
    }
  } else if (mood === 'curious') {
    if (
      place.primaryCategory === 'museum' ||
      place.primaryCategory === 'viewpoint' ||
      place.primaryCategory === 'neighborhood'
    ) {
      score += 18;
    }
  } else if (mood === 'shopping') {
    if (place.shoppingSpot || place.primaryCategory === 'market') {
      score += 20;
    }
  } else if (mood === 'quiet') {
    if (
      place.quietSpot ||
      place.primaryCategory === 'park' ||
      place.primaryCategory === 'museum'
    ) {
      score += 18;
    }
  } else if (mood === 'with_kids') {
    if (place.goodForChildren) score += 14;
    if (place.primaryCategory === 'park' || place.primaryCategory === 'museum') {
      score += 12;
    }
  }

  if (place.photos.length > 0) score += 3;
  return score;
}

function suggestedStopDuration(
  place: PlaceCandidate,
  tier: KillingTimeTier
): number {
  const baseByCategory: Record<PlaceCandidate['primaryCategory'], number> = {
    food: 45,
    park: 50,
    market: 55,
    museum: 75,
    viewpoint: 40,
    neighborhood: 60,
  };
  const base = baseByCategory[place.primaryCategory] ?? 50;
  if (tier === 'quick_escape') return Math.min(45, base);
  if (tier === 'full_day') return Math.min(105, Math.round(base * 1.25));
  return base;
}

export function buildItineraryStops(params: {
  airport: Airport;
  places: PlaceCandidate[];
  travelMatrix: TravelEstimate[];
  window: UsableWindowResult;
  tier: KillingTimeTier;
  filters: KillingTimeFilter[];
  dayOfWeek: number;
  currentTimeHHMM: string;
  exitMinutes: number;
  mood?: MoodEnergyOption | null;
  budgetMaxLevel?: BudgetMaxLevel;
  excludedPlaceIds?: string[];
}): {
  stops: ItineraryStop[];
  remainingUsableAfterTravelMinutes: number;
} {
  const {
    airport,
    places,
    travelMatrix,
    window,
    tier,
    filters,
    dayOfWeek,
    currentTimeHHMM,
    exitMinutes,
    mood = null,
    budgetMaxLevel = 3,
    excludedPlaceIds = [],
  } = params;

  if (!window.canLeaveAirport || places.length === 0) {
    return { stops: [], remainingUsableAfterTravelMinutes: 0 };
  }

  const matrixLookup: Record<string, TravelEstimate> = {};
  for (const est of travelMatrix) {
    matrixLookup[`${est.originId}->${est.destinationId}`] = est;
  }

  const airportNode = { id: airport.iata, lat: airport.lat, lon: airport.lon };
  const startCursor = parseHHMMToMinutes(currentTimeHHMM) + exitMinutes;
  const hardCutoff = startCursor + window.usableMinutes;

  const targetStopCount =
    tier === 'quick_escape' ? 2 : tier === 'half_day' ? 3 : 5;
  const maxOneWayMinutes =
    tier === 'quick_escape' ? 45 : tier === 'half_day' ? 75 : 90;

  const strictFilters = filters.filter(
    (f) => f !== 'food-first' && f !== 'outdoors' && f !== 'culture'
  );
  const preferenceFilters = filters.filter(
    (f) => f === 'food-first' || f === 'outdoors' || f === 'culture'
  );

  const excludedSet = new Set(excludedPlaceIds);
  const nonExcluded = places.filter((p) => !excludedSet.has(p.id));
  const activePlaces = nonExcluded.length > 0 ? nonExcluded : places;

  // Enforce strict constraints (accessibility, dietary, comfort, family-friendly, budget)
  let pool = activePlaces.filter((p) =>
    matchesFilters(p, strictFilters, budgetMaxLevel)
  );
  if (pool.length < 2) {
    pool = activePlaces.filter(
      (p) => priceLevelToNumber(p.priceLevel) <= budgetMaxLevel
    );
  }
  if (pool.length === 0) {
    pool = activePlaces;
  }

  const prefMatchedIds = new Set(
    pool
      .filter((p) => matchesFilters(p, preferenceFilters, budgetMaxLevel))
      .map((p) => p.id)
  );

  const viablePool = pool
    .map((place) => {
      const fromAirport = estimateDirectTravel(
        airportNode,
        { id: place.id, lat: place.lat, lon: place.lon },
        matrixLookup
      );
      return {
        place,
        fromAirport,
        matchesPref: prefMatchedIds.has(place.id),
        score: scorePlace(place, filters, fromAirport.minutes, mood),
      };
    })
    .filter((entry) => entry.fromAirport.minutes <= maxOneWayMinutes)
    .sort((a, b) => b.score - a.score);

  const chosen: Array<{
    place: PlaceCandidate;
    arrivalMin: number;
    departureMin: number;
    durationMinutes: number;
    travelFromPrevMinutes: number;
    travelDistanceKm: number;
    travelBackToAirportMinutes: number;
  }> = [];

  let cursorMin = startCursor;
  let prevNode: { id: string; lat: number; lon: number } = airportNode;
  const usedIds = new Set<string>();

  for (let slot = 0; slot < targetStopCount; slot++) {
    let bestCandidate: {
      place: PlaceCandidate;
      arrivalMin: number;
      departureMin: number;
      durationMinutes: number;
      travelFromPrevMinutes: number;
      travelDistanceKm: number;
      travelBackToAirportMinutes: number;
    } | null = null;

    const wantFoodFirst =
      slot === 0 && (filters.includes('food-first') || mood === 'hungry');
    const orderedCandidates = wantFoodFirst
      ? [
          ...viablePool.filter(
            (c) =>
              c.place.primaryCategory === 'food' ||
              c.place.primaryCategory === 'market'
          ),
          ...viablePool.filter(
            (c) =>
              c.place.primaryCategory !== 'food' &&
              c.place.primaryCategory !== 'market'
          ),
        ]
      : viablePool;

    for (const { place } of orderedCandidates) {
      if (usedIds.has(place.id)) continue;

      const leg = estimateDirectTravel(
        prevNode,
        { id: place.id, lat: place.lat, lon: place.lon },
        matrixLookup
      );
      const backLeg = estimateDirectTravel(
        { id: place.id, lat: place.lat, lon: place.lon },
        airportNode,
        matrixLookup
      );

      const arrivalMin = cursorMin + leg.minutes;
      let duration = suggestedStopDuration(place, tier);
      const latestDeparture = hardCutoff - backLeg.minutes;

      if (arrivalMin + 25 > latestDeparture) {
        continue;
      }
      if (arrivalMin + duration > latestDeparture) {
        duration = Math.max(25, Math.floor((latestDeparture - arrivalMin) / 5) * 5);
      }
      const departureMin = arrivalMin + duration;

      const dayBase = parseHHMMToMinutes(currentTimeHHMM);
      const arrOffset = arrivalMin - dayBase + parseHHMMToMinutes(currentTimeHHMM);
      const depOffset = departureMin - dayBase + parseHHMMToMinutes(currentTimeHHMM);

      if (!isPlaceOpenDuringWindow(place, dayOfWeek, arrOffset, depOffset)) {
        continue;
      }

      bestCandidate = {
        place,
        arrivalMin,
        departureMin,
        durationMinutes: duration,
        travelFromPrevMinutes: leg.minutes,
        travelDistanceKm: leg.km,
        travelBackToAirportMinutes: backLeg.minutes,
      };
      break;
    }

    if (!bestCandidate) break;

    usedIds.add(bestCandidate.place.id);
    chosen.push(bestCandidate);
    cursorMin = bestCandidate.departureMin;
    prevNode = {
      id: bestCandidate.place.id,
      lat: bestCandidate.place.lat,
      lon: bestCandidate.place.lon,
    };
  }

  const totalTravelMinutes = chosen.reduce((sum, s, idx) => {
    const returnLeg =
      idx === chosen.length - 1 ? s.travelBackToAirportMinutes : 0;
    return sum + s.travelFromPrevMinutes + returnLeg;
  }, 0);

  const stops: ItineraryStop[] = chosen.map((item, idx) => {
    const nextStop = chosen[idx + 1];
    return {
      order: idx + 1,
      place: item.place,
      arrivalHHMM: minutesToHHMM(item.arrivalMin),
      departureHHMM: minutesToHHMM(item.departureMin),
      durationMinutes: item.durationMinutes,
      travelFromPrevMinutes: item.travelFromPrevMinutes,
      travelDistanceKm: item.travelDistanceKm,
      travelToNextMinutes: nextStop
        ? nextStop.travelFromPrevMinutes
        : item.travelBackToAirportMinutes,
      travelBackToAirportMinutes: item.travelBackToAirportMinutes,
      description: item.place.worthItSentence || item.place.summaryHint,
      highlight: `Rated ${item.place.rating.toFixed(1)} (${item.place.userRatingCount.toLocaleString()} reviews)`,
      costLabel:
        item.place.typicalCostEstimate ||
        priceLevelToLabel(item.place.priceLevel),
      includedInCustomPlan: true,
    };
  });

  return {
    stops,
    remainingUsableAfterTravelMinutes: Math.max(
      0,
      window.usableMinutes - totalTravelMinutes
    ),
  };
}

export interface TwoHourShortcutPlan {
  seeStop: ItineraryStop | null;
  mealStop: ItineraryStop | null;
  fastestReturnNote: string;
  totalMinutesOutside: number;
}

/**
 * "If you only have 2 hours": picks 1 nearby thing to see + 1 nearby meal + fastest way back.
 */
export function buildTwoHourShortcutPlan(params: {
  airport: Airport;
  places: PlaceCandidate[];
  travelMatrix: TravelEstimate[];
  window: UsableWindowResult;
  dayOfWeek: number;
  currentTimeHHMM: string;
  exitMinutes: number;
  budgetMaxLevel?: BudgetMaxLevel;
}): TwoHourShortcutPlan {
  const {
    airport,
    places,
    travelMatrix,
    window,
    dayOfWeek,
    currentTimeHHMM,
    exitMinutes,
    budgetMaxLevel = 3,
  } = params;

  if (!window.canLeaveAirport || places.length === 0) {
    return {
      seeStop: null,
      mealStop: null,
      fastestReturnNote: `Stay inside ${airport.iata} terminal.`,
      totalMinutesOutside: 0,
    };
  }

  const matrixLookup: Record<string, TravelEstimate> = {};
  for (const est of travelMatrix) {
    matrixLookup[`${est.originId}->${est.destinationId}`] = est;
  }

  const airportNode = { id: airport.iata, lat: airport.lat, lon: airport.lon };
  const startCursor = parseHHMMToMinutes(currentTimeHHMM) + exitMinutes;
  const maxOutsideWindow = Math.min(120, window.usableMinutes);
  const hardCutoff = startCursor + maxOutsideWindow;

  const affordable = places.filter(
    (p) => priceLevelToNumber(p.priceLevel) <= budgetMaxLevel
  );
  const sourcePool = affordable.length > 0 ? affordable : places;

  const sortedClosest = [...sourcePool]
    .map((place) => ({
      place,
      fromAirport: estimateDirectTravel(
        airportNode,
        { id: place.id, lat: place.lat, lon: place.lon },
        matrixLookup
      ),
    }))
    .sort((a, b) => a.fromAirport.minutes - b.fromAirport.minutes || b.place.rating - a.place.rating);

  const seeCandidate =
    sortedClosest.find(
      (c) =>
        c.place.primaryCategory !== 'food' &&
        isPlaceOpenDuringWindow(
          c.place,
          dayOfWeek,
          startCursor + c.fromAirport.minutes,
          startCursor + c.fromAirport.minutes + 25
        )
    ) || sortedClosest[0];

  const mealCandidate =
    sortedClosest.find(
      (c) =>
        c.place.id !== seeCandidate?.place.id &&
        (c.place.primaryCategory === 'food' || c.place.primaryCategory === 'market') &&
        isPlaceOpenDuringWindow(
          c.place,
          dayOfWeek,
          startCursor + c.fromAirport.minutes + 25,
          startCursor + c.fromAirport.minutes + 60
        )
    ) ||
    sortedClosest.find((c) => c.place.id !== seeCandidate?.place.id) ||
    null;

  let cursorMin = startCursor;
  let seeStop: ItineraryStop | null = null;
  let mealStop: ItineraryStop | null = null;

  if (seeCandidate) {
    const leg1 = seeCandidate.fromAirport;
    const arrival1 = cursorMin + leg1.minutes;
    const seeNode = {
      id: seeCandidate.place.id,
      lat: seeCandidate.place.lat,
      lon: seeCandidate.place.lon,
    };
    const back1 = estimateDirectTravel(seeNode, airportNode, matrixLookup);

    let maxDuration1 = hardCutoff - arrival1 - back1.minutes;
    if (mealCandidate) {
      const mealNode = {
        id: mealCandidate.place.id,
        lat: mealCandidate.place.lat,
        lon: mealCandidate.place.lon,
      };
      const leg2Preview = estimateDirectTravel(seeNode, mealNode, matrixLookup);
      const back2Preview = estimateDirectTravel(mealNode, airportNode, matrixLookup);
      // Reserve at least 20 minutes for the meal plus transit to meal & back
      maxDuration1 = Math.min(
        maxDuration1,
        hardCutoff - arrival1 - leg2Preview.minutes - back2Preview.minutes - 20
      );
    }

    const duration1 = Math.min(35, Math.floor(maxDuration1 / 5) * 5);
    if (duration1 >= 15) {
      const departure1 = arrival1 + duration1;
      seeStop = {
        order: 1,
        place: seeCandidate.place,
        arrivalHHMM: minutesToHHMM(arrival1),
        departureHHMM: minutesToHHMM(departure1),
        durationMinutes: duration1,
        travelFromPrevMinutes: leg1.minutes,
        travelDistanceKm: leg1.km,
        travelToNextMinutes: mealCandidate ? 10 : back1.minutes,
        travelBackToAirportMinutes: back1.minutes,
        description: seeCandidate.place.worthItSentence || seeCandidate.place.summaryHint,
        highlight: `Quick visit · Rated ${seeCandidate.place.rating.toFixed(1)}`,
        costLabel:
          seeCandidate.place.typicalCostEstimate ||
          priceLevelToLabel(seeCandidate.place.priceLevel),
        includedInCustomPlan: true,
      };
      cursorMin = departure1;
    }
  }

  if (mealCandidate) {
    const prevNode = seeStop
      ? { id: seeStop.place.id, lat: seeStop.place.lat, lon: seeStop.place.lon }
      : airportNode;
    const leg2 = estimateDirectTravel(
      prevNode,
      { id: mealCandidate.place.id, lat: mealCandidate.place.lat, lon: mealCandidate.place.lon },
      matrixLookup
    );
    const back2 = estimateDirectTravel(
      { id: mealCandidate.place.id, lat: mealCandidate.place.lat, lon: mealCandidate.place.lon },
      airportNode,
      matrixLookup
    );
    const arrival2 = cursorMin + leg2.minutes;
    const remainingForMeal = hardCutoff - back2.minutes - arrival2;
    if (remainingForMeal >= 20) {
      const duration2 = Math.min(35, Math.floor(remainingForMeal / 5) * 5);
      const departure2 = arrival2 + duration2;
      if (seeStop) {
        seeStop.travelToNextMinutes = leg2.minutes;
      }
      mealStop = {
        order: seeStop ? 2 : 1,
        place: mealCandidate.place,
        arrivalHHMM: minutesToHHMM(arrival2),
        departureHHMM: minutesToHHMM(departure2),
        durationMinutes: duration2,
        travelFromPrevMinutes: leg2.minutes,
        travelDistanceKm: leg2.km,
        travelToNextMinutes: back2.minutes,
        travelBackToAirportMinutes: back2.minutes,
        description: mealCandidate.place.worthItSentence || mealCandidate.place.summaryHint,
        highlight: `Quick meal · Rated ${mealCandidate.place.rating.toFixed(1)}`,
        costLabel:
          mealCandidate.place.typicalCostEstimate ||
          priceLevelToLabel(mealCandidate.place.priceLevel),
        includedInCustomPlan: true,
      };
      cursorMin = departure2 + back2.minutes;
    }
  } else if (seeStop) {
    cursorMin += seeStop.travelBackToAirportMinutes;
  }

  const lastStop = mealStop || seeStop;
  const fastestReturnNote = lastStop
    ? `Head straight back to ${airport.iata} by train or licensed taxi (around ${lastStop.travelBackToAirportMinutes} min) to arrive before ${window.backAtAirportByHHMM}.`
    : `Stay inside ${airport.iata} terminal.`;

  return {
    seeStop,
    mealStop,
    fastestReturnNote,
    totalMinutesOutside: Math.max(0, Math.min(120, cursorMin - startCursor)),
  };
}

export interface AirportSideIdea {
  id: string;
  category: 'Food' | 'Lounge' | 'Quiet Corner';
  title: string;
  detail: string;
}

export function getAirportOnlyIdeas(airport: Airport): AirportSideIdea[] {
  return [
    {
      id: `${airport.iata}-food`,
      category: 'Food',
      title: `Find hot food away from the busiest part of ${airport.iata}`,
      detail:
        'Look for cafes before security or down quieter hallways. Lines are shorter and seats often have power outlets.',
    },
    {
      id: `${airport.iata}-lounge`,
      category: 'Lounge',
      title: 'Ask about airline lounge passes or food vouchers',
      detail:
        'If your delay is 3 hours or longer, ask the airline desk if they can give you meal vouchers (food tickets) or quiet lounge entry.',
    },
    {
      id: `${airport.iata}-quiet`,
      category: 'Quiet Corner',
      title: 'Rest near an empty boarding door (gate)',
      detail:
        'Gates with no flight leaving for 2 hours or more usually have plenty of empty seats, working power plugs, and less noise.',
    },
  ];
}
