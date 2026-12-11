import { z } from 'zod';

export const AirportSchema = z.object({
  iata: z.string().min(3).max(4),
  name: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
  region: z.enum(['EU', 'UK', 'US', 'IN', 'CA', 'OTHER']),
  lat: z.number(),
  lon: z.number(),
});

export const BoutInputSchema = z
  .object({
    airline: z.string().trim().min(1, 'Please enter the airline name.'),
    airlineCode: z.string().trim().min(2, 'Please enter a valid 2- or 3-letter airline code.').max(3),
    flightNumber: z.string().trim().min(2, 'Please enter a flight number (for example, BA177).'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid flight date.'),
    scheduledDeparture: z.string().min(4),
    scheduledArrival: z.string().min(4),
    origin: AirportSchema,
    destination: AirportSchema,
    bookingReference: z.string().trim().max(12),
    cabinClass: z.enum(['Economy', 'Premium Economy', 'Business', 'First']),
    passengers: z.number().int().min(1).max(9),
    passengerName: z.string().trim(),
    passengerEmail: z
      .string()
      .trim()
      .refine((v) => v === '' || z.string().email().safeParse(v).success, {
        message: 'Please enter a valid email address or leave it blank.',
      }),
  })
  .refine((data) => data.origin.iata !== data.destination.iata, {
    message: 'Your starting airport and destination airport must be different.',
    path: ['destination'],
  });

export const ReceiptInputSchema = z.object({
  category: z.enum([
    'Meals',
    'Hotel',
    'Transport',
    'Toiletries',
    'Communications',
    'Other',
  ]),
  description: z
    .string()
    .trim()
    .min(1, 'Please describe what you bought (for example, lunch or taxi).'),
  amount: z.number().positive('Please enter an amount greater than zero.'),
  currency: z.string().min(3).max(3),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  photoDataUrl: z.string().optional(),
});

export const GamePlanResponseSchema = z.object({
  generatedAt: z.string(),
  rebookOptions: z.array(
    z.object({
      id: z.string(),
      airline: z.string(),
      airlineCode: z.string().optional(),
      flightNumber: z.string(),
      departureAirportIata: z.string().optional(),
      arrivalAirportIata: z.string().optional(),
      isNearbyAirport: z.boolean().optional(),
      departureTime: z.string(),
      arrivalTime: z.string(),
      departureLocalIso: z.string().optional(),
      arrivalLocalIso: z.string().optional(),
      durationMinutes: z.number(),
      stops: z.number(),
      stopAirports: z.array(z.string()),
      isSameAirline: z.boolean().optional(),
      isPartner: z.boolean().optional(),
      tag: z.enum(['Earliest', 'Fewest stops', 'Same airline']),
      checkPriceUrl: z.string(),
      rationale: z.string(),
      dataSource: z.enum(['live', 'sample', 'cached']).optional(),
      calmScore: z.number().optional(),
      calmReason: z.string().optional(),
      whyThisOption: z.string().optional(),
      connectionMinutes: z.number().optional(),
      estimatedOutOfPocketUsd: z.number().optional(),
    })
  ),
  hotels: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      distanceKm: z.number(),
      distanceLabel: z.string(),
      address: z.string().optional(),
      photoUrl: z.string().optional(),
      checkPriceUrl: z.string().optional(),
      googleMapsUri: z.string().optional(),
      rating: z.number(),
      userRatingCount: z.number().optional(),
      hasShuttle: z.boolean(),
      notes: z.string(),
      dataSource: z.enum(['live', 'sample', 'cached']).optional(),
    })
  ),
  amenities: z.array(
    z.object({
      type: z.enum(['meal_voucher', 'lounge', 'rest']),
      title: z.string(),
      details: z.string(),
    })
  ),
  compensationReasoning: z.string(),
  doThisNow: z.array(
    z.object({
      id: z.string(),
      step: z.string(),
      timeframe: z.string(),
      detail: z.string(),
      urgent: z.boolean(),
    })
  ),
  rebookSource: z.enum(['live', 'sample', 'cached']).optional(),
  hotelsSource: z.enum(['live', 'sample', 'cached']).optional(),
  rebookCheckedAt: z.string().optional(),
  hotelsCheckedAt: z.string().optional(),
  selectedRebookId: z.string().optional(),
});

export const ClaimLetterResponseSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
});

export const KillingTimeEnrichmentResponseSchema = z.object({
  orderRationale: z.string().min(1),
  stops: z.array(
    z.object({
      placeId: z.string().min(1),
      description: z.string().min(1),
      highlight: z.string().min(1),
    })
  ),
});

export const SavedTravelerSchema = z.object({
  id: z.string().max(64).optional(),
  relationLabel: z.string().max(40).optional(),
  fullName: z.string().max(120),
  email: z.string().max(200),
  phone: z.string().max(40),
  dateOfBirth: z.string().max(10).optional(),
  homeAirportIata: z.string().max(4).optional(),
  usualOriginIata: z.string().max(4).optional(),
  usualDestinationIata: z.string().max(4).optional(),
  seatPreference: z.enum(['any', 'window', 'aisle', 'extra_legroom']).default('any'),
  bagPreference: z.enum(['carry_on_only', 'one_checked_bag']).default('carry_on_only'),
  mealPreference: z
    .enum(['standard', 'vegetarian', 'vegan', 'halal', 'jain', 'gluten_free'])
    .optional(),
  tripsCount: z.number().min(0).max(10000).optional(),
});

export const UserSettingsSchema = z.object({
  homeAirportIata: z.string().min(3).max(4).default('LHR'),
  preferredCurrency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD']).default('USD'),
  textSize: z.enum(['normal', 'large', 'xlarge']).default('normal'),
  theme: z
    .enum(['calm_blue', 'sunrise', 'lagoon', 'boarding_pass', 'night', 'light', 'dark'])
    .default('calm_blue')
    .transform((val) => {
      if (val === 'light') return 'calm_blue' as const;
      if (val === 'dark') return 'night' as const;
      return val;
    }),
  language: z.enum(['en', 'es', 'fr', 'hi']).default('en'),
  savedTraveler: SavedTravelerSchema.optional(),
  savedTravelers: z.array(SavedTravelerSchema).max(10).optional(),
  emergencyContactName: z.string().default(''),
  emergencyContactPhone: z.string().default(''),
  emergencyContactEmail: z.string().default(''),
});

