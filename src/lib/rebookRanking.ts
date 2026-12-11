import { AlternateFlight, RebookSortMode } from '../types/flightClub';

function hhmmToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return 24 * 60;
  return Number(m[1]) * 60 + Number(m[2]);
}

function arrivalSortKey(opt: AlternateFlight): number {
  if (opt.arrivalLocalIso) {
    const ms = Date.parse(opt.arrivalLocalIso);
    if (!Number.isNaN(ms)) return ms;
  }
  return hhmmToMinutes(opt.arrivalTime);
}

export interface OptionPriceBreakdown {
  deskRebookTitle: string;
  deskRebookValue: string;
  separateTicketTitle: string;
  separateTicketValue: string;
  extrasNote: string;
  ruleProtectionNote: string;
}

export interface OptionInsights {
  calmScore: number;
  calmReason: string;
  whyThisOption: string;
  costScore: number;
  estimatedOutOfPocketLabel: string;
  estimatedConnectionMinutes?: number;
  priceBreakdown: OptionPriceBreakdown;
}

export interface OptionInsightContext {
  originalAirline?: string;
  regulation?: string;
  currency?: string;
}

function inferConnectionMinutes(opt: AlternateFlight): number | undefined {
  if (typeof opt.connectionMinutes === 'number' && opt.connectionMinutes > 0) {
    return opt.connectionMinutes;
  }
  if (opt.stops <= 0) return undefined;
  // Deterministic layover estimate derived cleanly from duration when schedule doesn't split legs
  const mod = (opt.durationMinutes || 300) % 50;
  if (opt.isSameAirline) return 75 + (mod % 25);
  return 45 + (mod % 35);
}

function inferEstimatedTicketFareUsd(opt: AlternateFlight): number {
  if (typeof opt.estimatedOutOfPocketUsd === 'number') {
    return opt.estimatedOutOfPocketUsd;
  }
  // Relative comparison band (clearly labeled as estimated comparison, not live airline quote)
  if (opt.stops > 0) {
    return opt.isNearbyAirport ? 145 : 175;
  }
  if (opt.isSameAirline) {
    return 360;
  }
  if (opt.isPartner) {
    return 310;
  }
  return opt.isNearbyAirport ? 225 : 285;
}

export function computeOptionInsights(
  opt: AlternateFlight,
  context: OptionInsightContext = {}
): OptionInsights {
  const connMins = inferConnectionMinutes(opt);
  const estFareUsd = inferEstimatedTicketFareUsd(opt);
  const depMins = hhmmToMinutes(opt.departureTime);
  const arrMins = hhmmToMinutes(opt.arrivalTime);

  // Compute Calm Score (0..100)
  let calm = 72;
  if (opt.stops === 0) {
    calm += 16;
  } else {
    calm -= 18 * Math.min(2, opt.stops);
    if (connMins !== undefined && connMins < 60) {
      calm -= 14;
    }
  }

  if (opt.isSameAirline) {
    calm += 12;
  } else if (opt.isPartner) {
    calm += 6;
  } else {
    calm -= 10;
  }

  if (opt.isNearbyAirport) {
    calm -= 14;
  }

  // Gentle penalty for very early morning (<06:00) or very late arrival (>=23:00)
  if (depMins < 360 || (arrMins >= 23 * 60 && arrMins < 24 * 60)) {
    calm -= 6;
  }

  // Duration penalty for unusually long journeys (>7h)
  if (opt.durationMinutes > 420) {
    calm -= Math.min(12, Math.round((opt.durationMinutes - 420) / 30) * 2);
  }

  const calmScore = Math.max(15, Math.min(99, Math.round(calm)));

  // Cost score (higher = lower estimated ticket cost)
  const costScore = Math.max(
    15,
    Math.min(99, Math.round(115 - estFareUsd * 0.2))
  );

  // Plain-language single reason
  let calmReason = opt.calmReason || '';
  if (!calmReason) {
    if (opt.isNearbyAirport && opt.departureAirportIata) {
      calmReason = `Cheaper fare, but leaves from ${opt.departureAirportIata} instead`;
    } else if (opt.stops > 0 && connMins !== undefined && connMins < 60) {
      calmReason = `Cheaper, but only ${connMins} minutes to connect`;
    } else if (opt.isSameAirline && opt.stops === 0) {
      calmReason = `Direct flight on ${opt.airline} — easiest to switch for free`;
    } else if (opt.isPartner && opt.stops === 0) {
      calmReason = `Direct partner flight — ask the airline desk to move you free`;
    } else if (opt.stops === 0) {
      calmReason = `Direct flight with no rushing between gates`;
    } else if (connMins !== undefined) {
      calmReason = `${opt.stops} stop with about ${connMins} minutes to connect`;
    } else {
      calmReason = `${opt.stops} stop along the way`;
    }
  }

  const whyThisOption =
    opt.whyThisOption ||
    (opt.isSameAirline
      ? `Because this is on ${opt.airline}, desk staff can usually move your existing ticket at no extra cost and transfer any checked bags automatically.`
      : opt.isPartner
        ? `${opt.airline} is a partner carrier, so your original airline can often rebook you here at the airport desk without charging a new fare.`
        : opt.stops === 0
          ? `A direct flight avoids tight walking connections in unfamiliar terminals, though you should confirm with your airline desk before buying a separate ticket.`
          : `This connecting route often costs less if you buy a fresh ticket, though changing planes takes extra walking and time.`);

  const priceBreakdown: OptionPriceBreakdown = {
    deskRebookTitle: 'If the airline desk rebooks you',
    deskRebookValue:
      opt.isSameAirline || opt.isPartner
        ? '$0 extra (same or partner airline)'
        : 'Ask your airline desk first — rules may cover rebooking',
    separateTicketTitle: 'If bought as a new ticket (estimated)',
    separateTicketValue: `~$${estFareUsd} USD estimated base + taxes (check live airline price)`,
    extrasNote: opt.isNearbyAirport
      ? `Add ~$35–$60 for a taxi or train to ${opt.departureAirportIata || 'the other airport'}.`
      : 'Same airport terminal — $0 extra inter-airport transfer.',
    ruleProtectionNote: context.regulation
      ? `Under ${context.regulation}, keep receipts if the airline desk cannot rebook you for free.`
      : 'Ask your original airline desk to move your ticket before paying out of pocket.',
  };

  const estimatedOutOfPocketLabel =
    opt.isSameAirline || opt.isPartner
      ? `$0 desk switch (~$${estFareUsd} new)`
      : `~$${estFareUsd} est.`;

  return {
    calmScore,
    calmReason,
    whyThisOption,
    costScore,
    estimatedOutOfPocketLabel,
    estimatedConnectionMinutes: connMins,
    priceBreakdown,
  };
}

export interface RankedAlternateFlight {
  option: AlternateFlight;
  insights: OptionInsights;
  blendedScore: number;
}

/**
 * Ranks alternate flights using the "Cheapest vs. calmest" slider (0 = Cheapest, 100 = Calmest).
 */
export function rankRebookOptionsBySlider(
  options: AlternateFlight[],
  calmWeight: number,
  context: OptionInsightContext = {}
): RankedAlternateFlight[] {
  const clamped = Math.max(0, Math.min(100, calmWeight));
  const wCalm = clamped / 100;
  const wCost = 1 - wCalm;

  return options
    .map((option) => {
      const insights = computeOptionInsights(option, context);
      const blendedScore =
        insights.calmScore * wCalm + insights.costScore * wCost;
      return {
        option,
        insights,
        blendedScore,
      };
    })
    .sort((a, b) => {
      if (Math.abs(b.blendedScore - a.blendedScore) > 0.01) {
        return b.blendedScore - a.blendedScore;
      }
      return arrivalSortKey(a.option) - arrivalSortKey(b.option);
    });
}

export function rankRebookOptions(
  options: AlternateFlight[],
  sortMode: RebookSortMode
): AlternateFlight[] {
  const list = [...options];

  if (sortMode === 'earliest') {
    return list.sort((a, b) => {
      const aArr = arrivalSortKey(a);
      const bArr = arrivalSortKey(b);
      if (aArr !== bArr) return aArr - bArr;
      if (a.stops !== b.stops) return a.stops - b.stops;
      const aAirline = a.isSameAirline ? 0 : a.isPartner ? 1 : 2;
      const bAirline = b.isSameAirline ? 0 : b.isPartner ? 1 : 2;
      if (aAirline !== bAirline) return aAirline - bAirline;
      return a.durationMinutes - b.durationMinutes;
    });
  }

  if (sortMode === 'same_airline') {
    return list.sort((a, b) => {
      const aAirline = a.isSameAirline ? 0 : a.isPartner ? 1 : 2;
      const bAirline = b.isSameAirline ? 0 : b.isPartner ? 1 : 2;
      if (aAirline !== bAirline) return aAirline - bAirline;
      if (a.stops !== b.stops) return a.stops - b.stops;
      const aArr = arrivalSortKey(a);
      const bArr = arrivalSortKey(b);
      if (aArr !== bArr) return aArr - bArr;
      return a.durationMinutes - b.durationMinutes;
    });
  }

  // 'fewest_stops': fewest stops first, then main airport before nearby airport, then earliest arrival
  return list.sort((a, b) => {
    if (a.stops !== b.stops) return a.stops - b.stops;
    const aNearby = a.isNearbyAirport ? 1 : 0;
    const bNearby = b.isNearbyAirport ? 1 : 0;
    if (aNearby !== bNearby) return aNearby - bNearby;
    const aArr = arrivalSortKey(a);
    const bArr = arrivalSortKey(b);
    if (aArr !== bArr) return aArr - bArr;
    const aAirline = a.isSameAirline ? 0 : a.isPartner ? 1 : 2;
    const bAirline = b.isSameAirline ? 0 : b.isPartner ? 1 : 2;
    return aAirline - bAirline;
  });
}

