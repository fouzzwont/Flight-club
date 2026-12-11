/**
 * Editable passenger rights configuration.
 * All regulatory figures and thresholds are marked TODO-verify for periodic legal review.
 */

export const COMPENSATION_RULES_CONFIG = {
  disclaimer:
    'These are estimates. Rules can change. Please check with the airline or the official authority before acting.',

  eu261: {
    regulationName: 'EU261 (European Union passenger rights rules)', // TODO-verify
    currency: 'EUR', // TODO-verify
    arrivalDelayThresholdMinutes: 180, // TODO-verify (3+ hours at final destination)
    shortHaulMaxKm: 1500, // TODO-verify
    mediumHaulMaxKm: 3500, // TODO-verify
    amounts: {
      shortHaul: 250, // TODO-verify (<= 1,500 km)
      mediumHaul: 400, // TODO-verify (1,500 - 3,500 km or intra-EU > 1,500 km)
      longHaul: 600, // TODO-verify (> 3,500 km extra-EU)
      longHaulReduced3to4h: 300, // TODO-verify (3-4h arrival delay on >3,500 km extra-EU)
    },
    careThresholdsMinutes: {
      shortHaul: 120, // TODO-verify (2h)
      mediumHaul: 180, // TODO-verify (3h)
      longHaul: 240, // TODO-verify (4h)
    },
    refundAbandonThresholdMinutes: 300, // TODO-verify (5h)
    deadline:
      'Usually 2 to 6 years from your flight date, depending on the country (for example, 3 years in Germany, 5 years in France).', // TODO-verify
  },

  uk261: {
    regulationName: 'UK261 (United Kingdom passenger rights rules)', // TODO-verify
    currency: 'GBP', // TODO-verify
    arrivalDelayThresholdMinutes: 180, // TODO-verify
    shortHaulMaxKm: 1500, // TODO-verify
    mediumHaulMaxKm: 3500, // TODO-verify
    amounts: {
      shortHaul: 220, // TODO-verify
      mediumHaul: 350, // TODO-verify
      longHaul: 520, // TODO-verify
      longHaulReduced3to4h: 260, // TODO-verify
    },
    careThresholdsMinutes: {
      shortHaul: 120, // TODO-verify
      mediumHaul: 180, // TODO-verify
      longHaul: 240, // TODO-verify
    },
    refundAbandonThresholdMinutes: 300, // TODO-verify
    deadline:
      'Up to 6 years from your flight date in England and Wales (5 years in Scotland).', // TODO-verify
  },

  indiaDgca: {
    regulationName: 'India DGCA (India aviation passenger rights rules)', // TODO-verify
    currency: 'INR', // TODO-verify
    mealDelayThresholdsMinutes: {
      shortFlight: 120, // TODO-verify (2h+ delay for flights up to 2.5h flight time)
      mediumFlight: 180, // TODO-verify (3h+ delay for flights 2.5h - 5h flight time)
      longFlight: 240, // TODO-verify (4h+ delay for flights > 5h flight time)
    },
    overnightOrExtendedDelayMinutes: 360, // TODO-verify (6h+ / >24h or overnight 20:00-03:00)
    cancellationCompensation: {
      shortBlockMaxKm: 800, // TODO-verify (approx <= 1h flight time)
      mediumBlockMaxKm: 1600, // TODO-verify (approx 1h - 2h flight time)
      shortBlockAmount: 5000, // TODO-verify (INR 5,000 or 100% one-way base fare + fuel charge, whichever is less)
      mediumBlockAmount: 7500, // TODO-verify (INR 7,500)
      longBlockAmount: 10000, // TODO-verify (INR 10,000)
    },
    deadline:
      'Send your request promptly through the airline help desk or the AirSewa portal. Keep your boarding pass and receipts.', // TODO-verify
  },

  usDot: {
    regulationName: 'US DOT (United States airline refund rules)', // TODO-verify
    currency: 'USD', // TODO-verify
    significantDelayDomesticMinutes: 180, // TODO-verify (3h+ domestic)
    significantDelayInternationalMinutes: 360, // TODO-verify (6h+ international)
    controllableCareThresholdMinutes: 180, // TODO-verify (carrier commitments on flightrights.gov)
    deadline:
      'If you turn down another flight and ask for a refund, the airline must return your money within 7 business days (credit card) or 20 calendar days (other payment methods).', // TODO-verify
  },

  canadaAppr: {
    regulationName: 'Canada APPR (Canadian air passenger rules)', // TODO-verify
    currency: 'CAD', // TODO-verify
    tier1MinMinutes: 180, // TODO-verify (3-6h)
    tier2MinMinutes: 360, // TODO-verify (6-9h)
    tier3MinMinutes: 540, // TODO-verify (9h+)
    largeCarrierAmounts: {
      tier1: 400, // TODO-verify
      tier2: 700, // TODO-verify
      tier3: 1000, // TODO-verify
    },
    deadline: 'Send a written request to the airline within 1 year of the flight problem.', // TODO-verify
  },

  montreal: {
    regulationName: 'Montreal Convention (International travel expense rules)', // TODO-verify
    currency: 'USD', // TODO-verify
    deadline: 'Requests for extra expenses caused by a delay must be sent within 2 years.', // TODO-verify
  },
} as const;
