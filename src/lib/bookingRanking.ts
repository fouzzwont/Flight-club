import { BookingCurrency, BookingFlightOffer } from '../types/booking';

export function formatBookingMoney(
  amount: number,
  currency: BookingCurrency
): string {
  const safe = Math.round(amount);
  switch (currency) {
    case 'INR':
      return `₹${safe.toLocaleString('en-IN')}`;
    case 'GBP':
      return `£${safe.toLocaleString('en-GB')}`;
    case 'EUR':
      return `€${safe.toLocaleString('en-IE')}`;
    default:
      return `$${safe.toLocaleString('en-US')}`;
  }
}

function parseClockMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function scoreSensibleTime(hhmm: string): number {
  const mins = parseClockMinutes(hhmm);
  if (mins === null) return 6;
  const hour = mins / 60;
  // Best gentle daytime hours (08:00 - 20:30)
  if (hour >= 8 && hour <= 20.5) return 10;
  // Early morning or late evening (06:00 - 08:00 or 20:30 - 22:30)
  if ((hour >= 6 && hour < 8) || (hour > 20.5 && hour <= 22.5)) return 7;
  // Red-eye or 4 AM rush (<06:00 or >22:30)
  return 2;
}

/**
 * Calm score (15-99) = fewer stops + longer/safer connections + shorter total time + sensible departure/arrival hours.
 */
export function computeBookingCalmScore(params: {
  stops: number;
  connectionMinutes?: number;
  durationMinutes: number;
  directBaselineMinutes?: number;
  departureTime: string;
  arrivalTime: string;
  freeChanges?: boolean;
}): number {
  const stopsScore = params.stops === 0 ? 40 : params.stops === 1 ? 18 : 4;

  let connectionScore = 20;
  if (params.stops > 0) {
    const conn = params.connectionMinutes ?? 60;
    if (conn >= 90) connectionScore = 17;
    else if (conn >= 60) connectionScore = 11;
    else connectionScore = 3;
  }

  const baseline = Math.max(45, params.directBaselineMinutes || params.durationMinutes || 120);
  const ratio = Math.max(1, (params.durationMinutes || baseline) / baseline);
  // 1.0x direct -> 20 pts; 1.8x long detour -> ~4 pts
  const timeEfficiencyScore = Math.max(2, Math.min(20, Math.round(20 - (ratio - 1) * 20)));

  const depScore = scoreSensibleTime(params.departureTime);
  const arrScore = scoreSensibleTime(params.arrivalTime);
  const sensibleHoursScore = depScore + arrScore; // max 20

  const raw = stopsScore + connectionScore + timeEfficiencyScore + sensibleHoursScore;
  const bonus = params.freeChanges ? 1 : 0;
  return Math.max(15, Math.min(98, Math.round(raw - 3 + bonus)));
}

/**
 * Live-ranks booking flight offers by "Cheapest vs. calmest" slider:
 * - calmWeight = 0: strictly cheapest total all-in price first
 * - calmWeight = 100: calmest reliability/stops/inclusions score first
 */
export function rankBookingOffersBySlider(
  offers: BookingFlightOffer[],
  calmWeight: number
): BookingFlightOffer[] {
  if (offers.length <= 1) return [...offers];
  const clamped = Math.max(0, Math.min(100, calmWeight));
  const wCalm = clamped / 100;
  const wCost = 1 - wCalm;

  const prices = offers.map((o) => o.totalForAllTravelers);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const span = Math.max(1, maxPrice - minPrice);

  return [...offers].sort((a, b) => {
    const aCostScore = 100 - ((a.totalForAllTravelers - minPrice) / span) * 60;
    const bCostScore = 100 - ((b.totalForAllTravelers - minPrice) / span) * 60;

    const aBlend = a.calmScore * wCalm + aCostScore * wCost;
    const bBlend = b.calmScore * wCalm + bCostScore * wCost;

    if (Math.abs(bBlend - aBlend) > 0.05) {
      return bBlend - aBlend;
    }
    return a.totalForAllTravelers - b.totalForAllTravelers;
  });
}

