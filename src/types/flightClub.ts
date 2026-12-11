import { BookingOrderSummary, SavedTraveler, TripBookingSummary } from './booking';

export type AirportRegion = 'EU' | 'UK' | 'US' | 'IN' | 'CA' | 'OTHER';

export interface Airport {
  iata: string;
  name: string;
  city: string;
  country: string;
  region: AirportRegion;
  lat: number;
  lon: number;
}

export type FlightStatus = 'on_time' | 'delayed' | 'canceled' | 'diverted';

export type DisruptionReason =
  | 'weather'
  | 'technical'
  | 'crew'
  | 'atc'
  | 'operational'
  | 'unknown';

export type DisruptionSeverity = 'none' | 'minor' | 'major' | 'critical';

export type CabinClass = 'Economy' | 'Premium Economy' | 'Business' | 'First';

export type RebookTag = 'Earliest' | 'Fewest stops' | 'Same airline';

export type RebookSortMode = 'earliest' | 'fewest_stops' | 'same_airline';

export type FlightDataSource = 'live' | 'sample' | 'cached';

export type NormalizedRawFlightStatus =
  | 'scheduled'
  | 'boarding'
  | 'departed'
  | 'arrived'
  | 'delayed'
  | 'canceled'
  | 'diverted'
  | 'unknown';

export type DelayBasis = 'arrival' | 'departure' | 'none';

export interface ConnectingFlightInfo {
  flightNumber: string;
  destinationIata: string;
  scheduledDeparture: string;
  minimumConnectionMinutes?: number;
}

export interface FlightDataMeta {
  dataSource: FlightDataSource;
  providerName: string;
  lastCheckedAt: string;
  rawStatus: NormalizedRawFlightStatus;
  delayBasis: DelayBasis;
  arrivalDelayMinutes: number | null;
  departureDelayMinutes: number | null;
  scheduledDepartureLocal?: string;
  estimatedDepartureLocal?: string;
  scheduledArrivalLocal?: string;
  estimatedArrivalLocal?: string;
  terminal?: string;
  arrivalTerminal?: string;
  arrivalGate?: string;
  rawReasonText?: string | null;
  divertedToIata?: string | null;
  codeshareNote?: string | null;
  missedConnectionDetail?: string | null;
  quotaPaused?: boolean;
  errorNotice?: string | null;
}

export interface FlightDataRuntimeConfig {
  dataMode: 'live' | 'demo';
  providerName: string;
  apiProvider: 'rapidapi' | 'apimarket' | 'mock';
  configured: boolean;
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
  quotaWarning: boolean;
  quotaPaused: boolean;
  cacheTtlSeconds: number;
  mapsHotelsConfigured: boolean;
}

export interface AlternateFlight {
  id: string;
  airline: string;
  airlineCode?: string;
  flightNumber: string;
  departureAirportIata?: string;
  arrivalAirportIata?: string;
  isNearbyAirport?: boolean;
  departureTime: string;
  arrivalTime: string;
  departureLocalIso?: string;
  arrivalLocalIso?: string;
  durationMinutes: number;
  stops: number;
  stopAirports: string[];
  isSameAirline?: boolean;
  isPartner?: boolean;
  tag: RebookTag;
  checkPriceUrl: string;
  rationale: string;
  dataSource?: FlightDataSource;
  calmScore?: number;
  calmReason?: string;
  whyThisOption?: string;
  connectionMinutes?: number;
  estimatedOutOfPocketUsd?: number;
}

export interface HotelOption {
  id: string;
  name: string;
  distanceKm: number;
  distanceLabel: string;
  address?: string;
  photoUrl?: string;
  checkPriceUrl?: string;
  googleMapsUri?: string;
  rating: number;
  userRatingCount?: number;
  hasShuttle: boolean;
  notes: string;
  dataSource?: FlightDataSource;
}

export interface AmenitySuggestion {
  type: 'meal_voucher' | 'lounge' | 'rest';
  title: string;
  details: string;
}

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type EligibilityVerdict = 'yes' | 'maybe' | 'no';

export interface CompensationAssessment {
  eligible: EligibilityVerdict;
  amount: number;
  amountPerPassenger: number;
  currency: string;
  regulation: string;
  reasoning: string;
  steps: string[];
  deadline: string;
  confidence: ConfidenceLevel;
  distanceKm: number;
  dutyOfCare: string[];
  caveats: string[];
  disclaimer: string;
  delayBasis?: DelayBasis;
  delayMinutesUsed?: number;
}

export interface ChecklistItem {
  id: string;
  step: string;
  timeframe: string;
  detail: string;
  urgent: boolean;
}

export interface GamePlan {
  generatedAt: string;
  rebookOptions: AlternateFlight[];
  hotels: HotelOption[];
  amenities: AmenitySuggestion[];
  compensationReasoning: string;
  doThisNow: ChecklistItem[];
  rebookSource?: FlightDataSource;
  hotelsSource?: FlightDataSource;
  rebookCheckedAt?: string;
  hotelsCheckedAt?: string;
  selectedRebookId?: string;
}

export type ClaimStatus =
  | 'Draft'
  | 'Sent'
  | 'Awaiting response'
  | 'Paid'
  | 'Rejected';

export interface ClaimHistoryEntry {
  date: string;
  status: ClaimStatus;
  note: string;
}

export interface ClaimRecord {
  status: ClaimStatus;
  letterSubject: string;
  letterBody: string;
  submittedDate: string;
  followUpDeadline: string;
  notes: string;
  history: ClaimHistoryEntry[];
}

export type ReceiptCategory =
  | 'Meals'
  | 'Hotel'
  | 'Transport'
  | 'Toiletries'
  | 'Communications'
  | 'Other';

export interface Receipt {
  id: string;
  category: ReceiptCategory;
  description: string;
  amount: number;
  currency: string;
  date: string;
  photoDataUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  simpleText?: string;
  createdAt: string;
}

export type KillingTimeFilter =
  | 'food-first'
  | 'outdoors'
  | 'culture'
  | 'budget'
  | 'family-friendly'
  | 'wheelchair-accessible'
  | 'low-walking'
  | 'seating-available'
  | 'step-free-access'
  | 'restrooms-nearby'
  | 'vegetarian'
  | 'vegan'
  | 'jain'
  | 'halal'
  | 'mild-spice';

export type MoodEnergyOption =
  | 'tired'
  | 'hungry'
  | 'curious'
  | 'shopping'
  | 'quiet'
  | 'with_kids';

export type BudgetMaxLevel = 0 | 1 | 2 | 3;

export type OpenStatusCode = 'open_now' | 'closing_soon' | 'closed' | 'check_hours';

export type TimeOfDaySegment = 'morning' | 'afternoon' | 'evening';

export type KillingTimeTier = 'quick_escape' | 'half_day' | 'full_day';

export type PriceLevelTag = 'FREE' | 'INEXPENSIVE' | 'MODERATE' | 'EXPENSIVE';

export interface OpeningPeriod {
  openDay: number; // 0 (Sunday) .. 6 (Saturday)
  openHour: number;
  openMinute: number;
  closeDay: number;
  closeHour: number;
  closeMinute: number;
}

export interface PlacePhotoAttribution {
  displayName: string;
  uri?: string;
}

export interface PlacePhoto {
  id: string;
  url: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions: PlacePhotoAttribution[];
}

export interface PlaceCandidate {
  id: string;
  name: string;
  primaryCategory: 'food' | 'park' | 'museum' | 'market' | 'viewpoint' | 'neighborhood';
  address: string;
  lat: number;
  lon: number;
  rating: number;
  userRatingCount: number;
  priceLevel: PriceLevelTag;
  open24h?: boolean;
  weekdayDescriptions: string[];
  periods: OpeningPeriod[];
  wheelchairAccessible: boolean;
  goodForChildren: boolean;
  lowWalking?: boolean;
  seatingAvailable?: boolean;
  stepFreeAccess?: boolean;
  restroomsNearby?: boolean;
  vegetarian?: boolean;
  vegan?: boolean;
  jain?: boolean;
  halal?: boolean;
  mildSpice?: boolean;
  shoppingSpot?: boolean;
  quietSpot?: boolean;
  worthItSentence?: string;
  bestTimeToVisit?: string;
  photoChecklistPrompt?: string;
  typicalCostEstimate?: string;
  googleMapsUri: string;
  photos: PlacePhoto[];
  summaryHint: string;
  dataSource: 'google' | 'mock';
}

export interface TravelEstimate {
  originId: string;
  destinationId: string;
  durationMinutes: number;
  distanceKm: number;
  mode: 'DRIVE' | 'TRANSIT';
  isEstimateFallback?: boolean;
}

export interface KillingTimeWindowConfig {
  airportIata: string;
  deadTimeMinutes: number;
  currentTimeHHMM: string;
  departureTimeHHMM: string;
  isInternational: boolean;
  exitMinutes: number;
  reEntryMinutes: number;
  checkInSecurityMinutes: number;
  overnight?: boolean;
}

export interface UsableWindowResult {
  deadTimeQualified: boolean;
  canLeaveAirport: boolean;
  deadTimeMinutes: number;
  totalBufferMinutes: number;
  usableMinutes: number;
  airportExitHHMM: string;
  backAtAirportByHHMM: string;
  backAtGateByHHMM: string;
  recommendedTier: KillingTimeTier;
  isAfterDark: boolean;
  needsTransitVisaCheck: boolean;
  reasonIfStayInside?: string;
}

export interface ItineraryStop {
  order: number;
  place: PlaceCandidate;
  arrivalHHMM: string;
  departureHHMM: string;
  durationMinutes: number;
  travelFromPrevMinutes: number;
  travelDistanceKm: number;
  travelToNextMinutes: number;
  travelBackToAirportMinutes: number;
  description: string;
  highlight: string;
  costLabel: string;
  includedInCustomPlan: boolean;
}

export interface TripPhotoDiaryEntry {
  dataUrl: string;
  prompt: string;
  caption?: string;
  takenAt: string;
}

export interface KillingTimePlan {
  id: string;
  boutId: string;
  airport: Airport;
  tier: KillingTimeTier;
  filters: KillingTimeFilter[];
  mood?: MoodEnergyOption | null;
  budgetMaxLevel?: BudgetMaxLevel;
  twoHourShortcut?: boolean;
  excludedPlaceIds?: string[];
  stopRatings?: Record<string, 'up' | 'down'>;
  photoDiary?: Record<string, TripPhotoDiaryEntry>;
  savedOfflineAt?: string;
  window: UsableWindowResult;
  config: KillingTimeWindowConfig;
  stops: ItineraryStop[];
  orderRationale: string;
  source: 'google' | 'mock';
  generatedAt: string;
  aiEnriched: boolean;
  visaAcknowledged: boolean;
}

export interface ReturnAlarm {
  id: string;
  boutId: string;
  airportIata: string;
  backAtAirportByHHMM: string;
  targetTimestampMs: number;
  active: boolean;
  triggered: boolean;
  createdAt: string;
}

export interface Bout {
  id: string;
  isSample?: boolean;
  airline: string;
  airlineCode: string;
  flightNumber: string;
  date: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  origin: Airport;
  destination: Airport;
  bookingReference: string;
  cabinClass: CabinClass;
  passengers: number;
  passengerName: string;
  passengerEmail: string;
  status: FlightStatus;
  delayMinutes: number;
  arrivalDelayMinutes?: number;
  departureDelayMinutes?: number;
  reason: DisruptionReason;
  newDeparture?: string;
  newArrival?: string;
  missedConnection?: boolean;
  connectingFlight?: ConnectingFlightInfo | null;
  terminal?: string;
  gate?: string;
  flightDataMeta?: FlightDataMeta | null;
  checklistState: Record<string, boolean>;
  gamePlan: GamePlan | null;
  killingTimePlan?: KillingTimePlan | null;
  returnAlarm?: ReturnAlarm | null;
  bookingSummary?: TripBookingSummary | null;
  claim: ClaimRecord;
  receipts: Receipt[];
  createdAt: string;
  updatedAt: string;
}

export interface ClubNotification {
  id: string;
  boutId?: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  createdAt: string;
  read: boolean;
}

export type PreferredCurrency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD';

export type TextSizeOption = 'normal' | 'large' | 'xlarge';

export type ThemeOption = 'calm_blue' | 'sunrise' | 'lagoon' | 'boarding_pass' | 'night';

export type LanguageCode = 'en' | 'es' | 'fr' | 'hi';

export interface UserSettings {
  homeAirportIata: string;
  preferredCurrency: PreferredCurrency;
  textSize: TextSizeOption;
  theme: ThemeOption;
  language?: LanguageCode;
  savedTraveler?: SavedTraveler;
  savedTravelers?: SavedTraveler[];
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactEmail: string;
}

export interface FlightClubState {
  bouts: Bout[];
  activeBoutId: string | null;
  notifications: ClubNotification[];
  chatsByBoutId: Record<string, ChatMessage[]>;
  orders?: BookingOrderSummary[];
  hasJoinedClub: boolean;
  settings: UserSettings;
}

export type AuthProviderId = 'google.com' | 'password';

export interface UserAccountProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  onboardingCompleted: boolean;
  acceptedTermsAt?: string;
  settings: UserSettings;
  notifications: ClubNotification[];
}

