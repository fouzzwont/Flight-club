import { Airport } from './flightClub';

export type BookingCurrency = 'USD' | 'INR' | 'GBP' | 'EUR';

export type SeatPreference = 'any' | 'window' | 'aisle' | 'extra_legroom';

export type BagPreference = 'carry_on_only' | 'one_checked_bag';

export type MealPreference =
  | 'standard'
  | 'vegetarian'
  | 'vegan'
  | 'halal'
  | 'jain'
  | 'gluten_free';

export type BookingDataMode = 'mock' | 'test' | 'live';

/**
 * Traveler Pass profile stored for one-tap repeat bookings.
 * Security rule: NEVER store card numbers, CVVs, or government/passport ID numbers.
 */
export interface SavedTraveler {
  id?: string;
  relationLabel?: string;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth?: string;
  homeAirportIata?: string;
  usualOriginIata?: string;
  usualDestinationIata?: string;
  seatPreference: SeatPreference;
  bagPreference: BagPreference;
  mealPreference?: MealPreference;
  tripsCount?: number;
}

export interface BookingSearchQuery {
  originIata: string;
  destinationIata: string;
  date: string;
  travelers: number;
}

export interface BookingIncluded {
  bagLabel: string;
  checkedBagIncluded: boolean;
  mealsLabel: string;
  changesLabel: string;
  freeChanges: boolean;
}

export interface BookingFlightOffer {
  id: string;
  airline: string;
  airlineCode: string;
  flightNumber: string;
  origin: Airport;
  destination: Airport;
  date: string;
  departureTime: string;
  arrivalTime: string;
  departureLocalIso?: string;
  arrivalLocalIso?: string;
  durationMinutes: number;
  stops: number;
  stopAirports: string[];
  connectionMinutes?: number;
  plainFareLabel: string;
  plainReliabilityLine: string;
  whyThisOption: string;
  calmScore: number;
  /** True when live historical on-time data backs the calm score; false => labeled "estimated". */
  onTimeDataAvailable?: boolean;
  currency: BookingCurrency;
  baseFarePerPerson: number;
  taxesAndFeesPerPerson: number;
  checkedBagFeePerPerson: number;
  totalPerPerson: number;
  totalForAllTravelers: number;
  travelers: number;
  included: BookingIncluded;
  seatsLeftLabel: string;
  externalBookingUrl: string;
  providerMode: 'mock' | 'duffel' | 'amadeus';
  duffelPassengerIds?: string[];
}

export interface BookingProviderInfo {
  activeMode: 'mock' | 'duffel' | 'amadeus';
  bookingDataMode: BookingDataMode;
  isTestMode: boolean;
  providerLabel: string;
  duffelConfigured: boolean;
  amadeusConfigured: boolean;
  indiaAndUpiGuidance: string;
}

export interface BookingSearchResult {
  query: BookingSearchQuery;
  offers: BookingFlightOffer[];
  providerInfo: BookingProviderInfo;
  searchedAt: string;
}

export type BookingFailureCode =
  | 'OFFER_EXPIRED'
  | 'PRICE_CHANGED'
  | 'BOOKING_FAILED';

export interface GetOfferResult {
  status: 'available' | 'expired' | 'price_changed';
  offer: BookingFlightOffer | null;
  previousTotal?: number;
  updatedTotal?: number;
  message?: string;
  checkedAt: string;
}

export interface SeatMapOption {
  designator: string;
  cabinClass: string;
  extraFee: number;
  currency: BookingCurrency;
  available: boolean;
  legroomNote?: string;
}

export interface BookingConfirmRequest {
  offerId: string;
  offer: BookingFlightOffer;
  travelers: number;
  traveler: SavedTraveler;
  addCheckedBag: boolean;
  confirmNewPrice?: boolean;
  expectedTotalAmount?: number;
  /** Optional QA hook honored only in mock/test modes to test expired/price-changed recovery. */
  simulateScenario?: 'normal' | 'expired' | 'price_changed' | 'failed';
}

export interface TripBookingSummary {
  orderId?: string;
  provider?: 'mock' | 'duffel' | 'amadeus';
  mode?: BookingDataMode;
  confirmationCode: string;
  currency: BookingCurrency;
  baseFareTotal: number;
  taxesAndFeesTotal: number;
  bagFeeTotal: number;
  totalPaid: number;
  plainFareLabel: string;
  includedSummary: string;
  seatPreference: SeatPreference;
  mealPreference?: MealPreference;
  isTestBooking: boolean;
  bookedAt: string;
  externalBookingUrl: string;
}

export interface BookingConfirmation {
  orderId: string;
  provider: 'mock' | 'duffel' | 'amadeus';
  mode: BookingDataMode;
  confirmationCode: string;
  bookingSummary: TripBookingSummary;
  traveler: SavedTraveler;
  offer: BookingFlightOffer;
}

export interface BookingOrderRecord {
  orderId: string;
  confirmationCode: string;
  provider: 'mock' | 'duffel' | 'amadeus';
  mode: BookingDataMode;
  status: 'confirmed' | 'pending' | 'canceled' | 'changed';
  isTestOrder: boolean;
  flightNumber: string;
  airline: string;
  originIata: string;
  destinationIata: string;
  date: string;
  departureTime: string;
  arrivalTime: string;
  totalAmount: number;
  currency: BookingCurrency;
  createdAt: string;
  updatedAt: string;
}

export interface BookingOrderSummary {
  id: string;
  orderId: string;
  provider: 'mock' | 'duffel' | 'amadeus';
  mode: BookingDataMode;
  flightNumber: string;
  airline: string;
  originIata: string;
  destinationIata: string;
  date: string;
  departureTime: string;
  arrivalTime: string;
  bookingReference: string;
  totalAmount: number;
  currency: BookingCurrency;
  status: 'confirmed' | 'pending' | 'canceled' | 'changed';
  isTestOrder: boolean;
  tripId?: string;
  createdAt: string;
  updatedAt: string;
}

