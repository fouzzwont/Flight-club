import { COMPENSATION_RULES_CONFIG } from '../config/compensationRules';
import { isEuCarrier, isIndianCarrier, isUkCarrier } from '../data/airports';
import {
  Airport,
  Bout,
  CompensationAssessment,
  DelayBasis,
  DisruptionSeverity,
} from '../types/flightClub';
import { formatPlainDuration } from './dateFormat';

export function getEffectiveDelayDetails(bout: Bout): {
  effectiveDelayMinutes: number;
  delayBasis: DelayBasis;
} {
  if (bout.status === 'on_time') {
    return { effectiveDelayMinutes: 0, delayBasis: 'none' };
  }
  if (
    typeof bout.arrivalDelayMinutes === 'number' &&
    !Number.isNaN(bout.arrivalDelayMinutes)
  ) {
    return {
      effectiveDelayMinutes: Math.max(0, bout.arrivalDelayMinutes),
      delayBasis: 'arrival',
    };
  }
  const basis: DelayBasis =
    bout.flightDataMeta?.delayBasis && bout.flightDataMeta.delayBasis !== 'none'
      ? bout.flightDataMeta.delayBasis
      : 'departure';
  return {
    effectiveDelayMinutes: Math.max(0, bout.delayMinutes || 0),
    delayBasis: basis,
  };
}

export function calculateGreatCircleKm(a: Airport, b: Airport): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function getDisruptionSeverity(bout: Bout): DisruptionSeverity {
  if (bout.status === 'on_time') return 'none';
  if (bout.status === 'canceled' || bout.status === 'diverted') return 'critical';
  const { effectiveDelayMinutes } = getEffectiveDelayDetails(bout);
  if (effectiveDelayMinutes >= 180 || bout.missedConnection) return 'major';
  return 'minor';
}

export function formatMinutesAsDuration(minutes: number): string {
  return formatPlainDuration(minutes);
}

export function evaluateCompensation(bout: Bout): CompensationAssessment {
  const cfg = COMPENSATION_RULES_CONFIG;
  const distanceKm = calculateGreatCircleKm(bout.origin, bout.destination);
  const passengers = Math.max(1, bout.passengers || 1);
  const { effectiveDelayMinutes, delayBasis } = getEffectiveDelayDetails(bout);
  const departureOnlyCaveat =
    delayBasis === 'departure' && bout.status === 'delayed'
      ? [
          'Estimated using departure delay because the airline has not updated the arrival time yet. EU/UK payment rules look at the final arrival time.',
        ]
      : [];
  const isExtraordinary = bout.reason === 'weather' || bout.reason === 'atc';
  const isControllable =
    bout.reason === 'technical' ||
    bout.reason === 'crew' ||
    bout.reason === 'operational';

  const euEligibleRoute =
    bout.origin.region === 'EU' ||
    (bout.destination.region === 'EU' && isEuCarrier(bout.airlineCode));
  const ukEligibleRoute =
    bout.origin.region === 'UK' ||
    (bout.destination.region === 'UK' &&
      (isUkCarrier(bout.airlineCode) || isEuCarrier(bout.airlineCode)));
  const indiaEligibleRoute =
    bout.origin.region === 'IN' ||
    (bout.destination.region === 'IN' && isIndianCarrier(bout.airlineCode));
  const caEligibleRoute =
    bout.origin.region === 'CA' || bout.destination.region === 'CA';
  const usEligibleRoute =
    bout.origin.region === 'US' || bout.destination.region === 'US';

  if (bout.status === 'on_time') {
    const reg = euEligibleRoute
      ? cfg.eu261.regulationName
      : ukEligibleRoute
        ? cfg.uk261.regulationName
        : indiaEligibleRoute
          ? cfg.indiaDgca.regulationName
          : caEligibleRoute
            ? cfg.canadaAppr.regulationName
            : usEligibleRoute
              ? cfg.usDot.regulationName
              : cfg.montreal.regulationName;
    const cur = ukEligibleRoute
      ? cfg.uk261.currency
      : euEligibleRoute
        ? cfg.eu261.currency
        : indiaEligibleRoute
          ? cfg.indiaDgca.currency
          : caEligibleRoute
            ? cfg.canadaAppr.currency
            : cfg.usDot.currency;

    return {
      eligible: 'no',
      amount: 0,
      amountPerPassenger: 0,
      currency: cur,
      regulation: reg,
      reasoning:
        'Your flight is on time right now. No payment for delays or cancellations applies.',
      steps: [
        'Keep your boarding pass (your paper or phone ticket) until you pick up your bags at the end of your trip.',
      ],
      deadline: 'No request is needed while the flight is on time.',
      confidence: 'High',
      distanceKm,
      dutyOfCare: [],
      caveats: [],
      disclaimer: cfg.disclaimer,
      delayBasis: 'none',
      delayMinutesUsed: 0,
    };
  }

  // 1. UK261 / EU261 evaluation
  if (ukEligibleRoute || euEligibleRoute) {
    const isUk = ukEligibleRoute && !euEligibleRoute;
    const rule = isUk ? cfg.uk261 : cfg.eu261;

    let bandAmount = 0;
    if (distanceKm <= rule.shortHaulMaxKm) {
      bandAmount = rule.amounts.shortHaul;
    } else if (distanceKm <= rule.mediumHaulMaxKm) {
      bandAmount = rule.amounts.mediumHaul;
    } else {
      const intraEu =
        bout.origin.region === 'EU' && bout.destination.region === 'EU';
      if (intraEu) {
        bandAmount = rule.amounts.mediumHaul;
      } else {
        bandAmount = rule.amounts.longHaul;
        if (
          bout.status === 'delayed' &&
          effectiveDelayMinutes >= rule.arrivalDelayThresholdMinutes &&
          effectiveDelayMinutes < 240
        ) {
          bandAmount = rule.amounts.longHaulReduced3to4h;
        }
      }
    }

    const delayThresholdCrossed =
      bout.status === 'canceled' ||
      bout.status === 'diverted' ||
      effectiveDelayMinutes >= rule.arrivalDelayThresholdMinutes ||
      Boolean(bout.missedConnection);

    const careThresholdMinutes =
      distanceKm <= rule.shortHaulMaxKm
        ? rule.careThresholdsMinutes.shortHaul
        : distanceKm <= rule.mediumHaulMaxKm
          ? rule.careThresholdsMinutes.mediumHaul
          : rule.careThresholdsMinutes.longHaul;

    const careDelayMinutes = Math.max(
      effectiveDelayMinutes,
      bout.departureDelayMinutes ?? 0
    );

    const careThresholdMet =
      bout.status === 'canceled' ||
      bout.status === 'diverted' ||
      careDelayMinutes >= careThresholdMinutes;

    const dutyOfCare: string[] = [];
    if (careThresholdMet) {
      dutyOfCare.push(
        'Free food and drinks while you wait (no matter what caused the problem).'
      );
      dutyOfCare.push('Two free phone calls or emails.');
      if (careDelayMinutes >= 360 || bout.status === 'canceled') {
        dutyOfCare.push(
          'A free hotel room and a ride to and from the hotel if you have to stay overnight.'
        );
      }
    } else {
      dutyOfCare.push(
        `Free food and drinks start after ${Math.round(careThresholdMinutes / 60)} hours of delay for a flight of this distance (${distanceKm.toLocaleString()} km).`
      );
    }

    if (
      bout.status === 'canceled' ||
      careDelayMinutes >= rule.refundAbandonThresholdMinutes
    ) {
      dutyOfCare.push(
        'You can choose a full cash refund (if you decide not to travel) or a free seat on the next available flight.'
      );
    }

    if (!delayThresholdCrossed) {
      return {
        eligible: 'no',
        amount: 0,
        amountPerPassenger: 0,
        currency: rule.currency,
        regulation: rule.regulationName,
        reasoning: `Your flight is ${formatMinutesAsDuration(effectiveDelayMinutes)} late (${delayBasis === 'arrival' ? 'at arrival' : 'estimated'}). Under ${rule.regulationName}, fixed cash payments usually start when a flight arrives 3 hours or more late.`,
        steps: [
          'Keep your boarding pass and write down the exact time the plane doors open when you land.',
          'Ask the airline desk for food or drink vouchers (meal tickets) if the delay reaches the care time.',
        ],
        deadline: rule.deadline,
        confidence: 'High',
        distanceKm,
        dutyOfCare,
        caveats: [
          'Whether you qualify depends on the time you arrive at your final airport (when the plane doors open), not when you take off.',
          ...departureOnlyCaveat,
        ],
        disclaimer: cfg.disclaimer,
        delayBasis,
        delayMinutesUsed: effectiveDelayMinutes,
      };
    }

    if (isExtraordinary) {
      return {
        eligible: 'no',
        amount: 0,
        amountPerPassenger: 0,
        currency: rule.currency,
        regulation: rule.regulationName,
        reasoning: `Extra cash payments (${rule.currency} ${bandAmount} per person) are usually not owed when the problem was outside the airline's control, such as ${bout.reason === 'weather' ? 'bad weather' : 'air traffic control delays'}. However, the airline must still give you food, drinks, a hotel if needed, and another flight.`,
        steps: [
          'Ask the airline desk to write down the exact reason for the flight problem.',
          'Save every receipt for food, hotel rooms, and taxis so you can ask the airline to pay you back.',
          'If other airlines flew on time that day, you can still ask the airline to review your request.',
        ],
        deadline: rule.deadline,
        confidence: 'Medium',
        distanceKm,
        dutyOfCare,
        caveats: [
          'If the airline says it was outside their control, they are required to prove it if asked.',
          ...departureOnlyCaveat,
        ],
        disclaimer: cfg.disclaimer,
        delayBasis,
        delayMinutesUsed: effectiveDelayMinutes,
      };
    }

    const eligible = isControllable ? 'yes' : 'maybe';
    const confidence = isControllable ? 'High' : 'Medium';
    const totalAmount = bandAmount * passengers;

    return {
      eligible,
      amount: totalAmount,
      amountPerPassenger: bandAmount,
      currency: rule.currency,
      regulation: rule.regulationName,
      reasoning: `Under ${rule.regulationName}, a ${bout.status === 'canceled' ? 'canceled flight' : bout.status === 'diverted' ? 'flight landing at another airport' : `${formatMinutesAsDuration(effectiveDelayMinutes)} delay (${delayBasis === 'arrival' ? 'arrival time' : 'departure time'})`} on this ${distanceKm.toLocaleString()} km trip may qualify for ${rule.currency} ${bandAmount} per person (${rule.currency} ${totalAmount.toLocaleString()} total for ${passengers} ${passengers > 1 ? 'travelers' : 'traveler'}), unless the airline proves the cause was outside their control.`,
      steps: [
        'Keep your boarding pass and your booking email.',
        'Ask the airline desk to write down why the flight had a problem.',
        'Save itemized receipts (showing each item paid) for meals, hotel rooms, and taxis.',
        'Send a written request asking the airline for the money owed.',
      ],
      deadline: rule.deadline,
      confidence,
      distanceKm,
      dutyOfCare,
      caveats: [
        'For canceled flights, extra cash is not owed if the airline told you at least 14 days before the flight or gave you another flight close to your original time.',
        'Send your request to the airline that actually flew the plane, even if you bought the ticket through a partner airline.',
        ...departureOnlyCaveat,
      ],
      disclaimer: cfg.disclaimer,
      delayBasis,
      delayMinutesUsed: effectiveDelayMinutes,
    };
  }

  // 2. India (DGCA) evaluation
  if (indiaEligibleRoute) {
    const rule = cfg.indiaDgca;
    const isShortBlock = distanceKm <= rule.cancellationCompensation.shortBlockMaxKm;
    const isMediumBlock = distanceKm <= rule.cancellationCompensation.mediumBlockMaxKm;

    const mealThreshold = isShortBlock
      ? rule.mealDelayThresholdsMinutes.shortFlight
      : isMediumBlock
        ? rule.mealDelayThresholdsMinutes.mediumFlight
        : rule.mealDelayThresholdsMinutes.longFlight;

    const cancellationAmount = isShortBlock
      ? rule.cancellationCompensation.shortBlockAmount
      : isMediumBlock
        ? rule.cancellationCompensation.mediumBlockAmount
        : rule.cancellationCompensation.longBlockAmount;

    const dutyOfCare: string[] = [];
    if (bout.status === 'canceled') {
      dutyOfCare.push(
        'Your choice of another flight at no extra cost, OR a full refund of your ticket.'
      );
      dutyOfCare.push(
        'Free food and drinks while you wait for the next flight at the airport.'
      );
    } else if (effectiveDelayMinutes >= mealThreshold) {
      dutyOfCare.push(
        `Free food and drinks (your delay is longer than the ${Math.round(mealThreshold / 60)}-hour rule for this flight distance).`
      );
    } else {
      dutyOfCare.push(
        `Free food and drinks start after ${Math.round(mealThreshold / 60)} hours of waiting.`
      );
    }

    if (
      effectiveDelayMinutes >= rule.overnightOrExtendedDelayMinutes ||
      bout.status === 'canceled'
    ) {
      dutyOfCare.push(
        'A free hotel room and airport ride if you face an overnight delay or a wait longer than 24 hours.'
      );
    }

    if (isExtraordinary) {
      return {
        eligible: 'no',
        amount: 0,
        amountPerPassenger: 0,
        currency: rule.currency,
        regulation: rule.regulationName,
        reasoning:
          'Under India travel rules (DGCA), extra cash is not owed when the problem is outside the airline’s control, such as bad weather or air traffic delays. However, you still have the right to food, drinks, another flight, or a ticket refund.',
        steps: [
          'Choose either another flight or a full ticket refund if your flight was canceled.',
          'Ask the airline desk for food, drinks, and a hotel room if you must wait overnight.',
        ],
        deadline: rule.deadline,
        confidence: 'Medium',
        distanceKm,
        dutyOfCare,
        caveats: [
          'Under India rules, cancellation payments are limited to the set INR amount or your one-way base fare plus fuel fee, whichever is lower.',
        ],
        disclaimer: cfg.disclaimer,
        delayBasis,
        delayMinutesUsed: effectiveDelayMinutes,
      };
    }

    if (bout.status === 'canceled') {
      const eligible = isControllable ? 'yes' : 'maybe';
      const total = cancellationAmount * passengers;
      return {
        eligible,
        amount: total,
        amountPerPassenger: cancellationAmount,
        currency: rule.currency,
        regulation: rule.regulationName,
        reasoning: `Under India travel rules (DGCA), if a flight is canceled with short notice (less than 24 hours before departure, or without 2 weeks' notice), you may qualify for up to INR ${cancellationAmount.toLocaleString()} per person (or your one-way base fare plus fuel fee, whichever is less), in addition to a refund or another flight.`,
        steps: [
          'Choose either a full refund or another flight at the airline desk.',
          'Ask for written confirmation showing why the flight was canceled.',
          'If the airline says no, you can ask their complaints office or use the AirSewa government website.',
        ],
        deadline: rule.deadline,
        confidence: isControllable ? 'High' : 'Medium',
        distanceKm,
        dutyOfCare,
        caveats: [
          'Payment limits are INR 5,000, 7,500, or 10,000 depending on flight length, or your one-way base fare plus fuel fee, whichever is lower.',
          'For delays without cancellation, there is no fixed cash payout, though you can ask for a full refund if the delay is over 6 hours.',
        ],
        disclaimer: cfg.disclaimer,
        delayBasis,
        delayMinutesUsed: effectiveDelayMinutes,
      };
    }

    return {
      eligible: effectiveDelayMinutes >= 360 ? 'maybe' : 'no',
      amount: 0,
      amountPerPassenger: 0,
      currency: rule.currency,
      regulation: rule.regulationName,
      reasoning:
        effectiveDelayMinutes >= 360
          ? 'India travel rules (DGCA) do not require extra cash payouts for delays alone. However, if your flight is more than 6 hours late, you can cancel your trip and receive a full ticket refund, plus meals and a hotel room for long overnight waits.'
          : 'India travel rules (DGCA) give you free food and drinks for qualifying delays. Extra cash payouts usually apply only to short-notice cancellations or if you are bumped from an overbooked flight.',
      steps: [
        'Ask the airline desk for food and drink vouchers.',
        'If the delay goes over 6 hours, you may ask for a full refund instead of flying.',
      ],
      deadline: rule.deadline,
      confidence: 'High',
      distanceKm,
      dutyOfCare,
      caveats: [
        'If the airline bumped you because the flight was overbooked, separate payments up to INR 20,000 may apply.',
      ],
      disclaimer: cfg.disclaimer,
      delayBasis,
      delayMinutesUsed: effectiveDelayMinutes,
    };
  }

  // 3. Canada APPR
  if (caEligibleRoute) {
    const rule = cfg.canadaAppr;
    let amount = 0;
    if (bout.status === 'canceled' || effectiveDelayMinutes >= rule.tier3MinMinutes) {
      amount = rule.largeCarrierAmounts.tier3;
    } else if (effectiveDelayMinutes >= rule.tier2MinMinutes) {
      amount = rule.largeCarrierAmounts.tier2;
    } else if (effectiveDelayMinutes >= rule.tier1MinMinutes) {
      amount = rule.largeCarrierAmounts.tier1;
    }

    const eligible = isExtraordinary
      ? 'no'
      : amount > 0
        ? isControllable
          ? 'yes'
          : 'maybe'
        : 'no';

    return {
      eligible,
      amount: isExtraordinary ? 0 : amount * passengers,
      amountPerPassenger: isExtraordinary ? 0 : amount,
      currency: rule.currency,
      regulation: rule.regulationName,
      reasoning:
        amount > 0 && !isExtraordinary
          ? `Large airlines flying to, from, or inside Canada may owe up to CAD $${amount} per person for delays or cancellations of 3 hours or more that were within the airline’s control.`
          : isExtraordinary
            ? 'If the problem was outside the airline’s control, extra cash is not owed under Canadian rules, though the airline must still rebook you.'
            : 'Your delay is currently under the 3-hour mark needed for cash payment under Canadian rules.',
      steps: [
        'Ask the airline desk to write down the reason for the flight problem.',
        'Ask for food, drinks, and a hotel room if the delay is 2 hours or more and caused by the airline.',
        'Send a written request to the airline asking for payment under Canadian travel rules.',
      ],
      deadline: rule.deadline,
      confidence: isControllable ? 'High' : 'Medium',
      distanceKm,
      dutyOfCare: [
        'After 2 hours (when caused by the airline): free food, drinks, and a way to call or message family.',
        'Overnight wait (when caused by the airline): a free hotel room and rides to and from the airport.',
      ],
      caveats: [
        'Smaller airlines have lower payment amounts (CAD $125, $250, or $500).',
        ...departureOnlyCaveat,
      ],
      disclaimer: cfg.disclaimer,
      delayBasis,
      delayMinutesUsed: effectiveDelayMinutes,
    };
  }

  // 4. US DOT Rules
  if (usEligibleRoute) {
    const rule = cfg.usDot;
    const isSignificant =
      bout.status === 'canceled' ||
      bout.status === 'diverted' ||
      effectiveDelayMinutes >= rule.significantDelayDomesticMinutes;

    const dutyOfCare = isControllable
      ? [
          'Most major US airlines promise meal vouchers (food tickets) if a delay within their control lasts 3 hours or more.',
          'Most major US airlines promise a hotel room and ride for overnight delays within their control (check flightrights.gov).',
          'Full cash refund to your original card if your flight is canceled or changed significantly (3+ hours inside the US, 6+ hours international) and you choose not to travel.',
        ]
      : [
          'Full cash refund to your original card if your flight is canceled or changed significantly (3+ hours inside the US, 6+ hours international) and you choose not to take another flight.',
          'US airlines are not required by law to pay for hotels or meals when delays are caused by bad weather or air traffic.',
        ];

    return {
      eligible: isSignificant ? 'maybe' : 'no',
      amount: 0,
      amountPerPassenger: 0,
      currency: rule.currency,
      regulation: rule.regulationName,
      reasoning:
        'US law does not require airlines to pay extra cash for delays. However, if your flight is canceled or changed significantly (3+ hours for US flights, 6+ hours for international flights) and you choose not to fly, the airline must give you a full cash refund to your original payment method.',
      steps: [
        'Decide whether you want another flight or a full cash refund.',
        'Do not accept a travel voucher (an airline gift credit) if you want your money back in cash.',
        'If the airline caused a delay over 3 hours, ask the airline desk for food or hotel vouchers.',
      ],
      deadline: rule.deadline,
      confidence: isSignificant ? 'High' : 'Medium',
      distanceKm,
      dutyOfCare,
      caveats: [
        'If you accept another flight or a travel voucher, you give up your right to an automatic cash refund.',
        'If you are bumped from an overbooked flight against your will, separate cash rules up to $775 or $1,550 may apply.',
      ],
      disclaimer: cfg.disclaimer,
      delayBasis,
      delayMinutesUsed: effectiveDelayMinutes,
    };
  }

  // 5. Fallback: Montreal Convention
  return {
    eligible: isControllable ? 'maybe' : 'no',
    amount: 0,
    amountPerPassenger: 0,
    currency: cfg.montreal.currency,
    regulation: cfg.montreal.regulationName,
    reasoning:
      'International flights outside EU, UK, India, US, and Canada rules are covered by an international agreement called the Montreal Convention. It does not pay fixed cash amounts, but it can pay you back for necessary costs like meals and hotel rooms.',
    steps: [
      'Save all itemized receipts (showing each item paid) for food, hotels, and taxis caused by the delay.',
      'Send a written request with copies of your receipts asking the airline to pay you back.',
    ],
    deadline: cfg.montreal.deadline,
    confidence: 'Low',
    distanceKm,
    dutyOfCare: [
      'You may be able to get paid back for necessary out-of-pocket costs caused by an international delay.',
    ],
    caveats: [
      'You must keep your receipts because this rule only pays back costs you can prove.',
    ],
    disclaimer: cfg.disclaimer,
    delayBasis,
    delayMinutesUsed: effectiveDelayMinutes,
  };
}

