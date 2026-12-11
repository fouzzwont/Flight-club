import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  ExternalLink,
  HelpCircle,
  Loader2,
  Luggage,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import { AirportSelect } from '../components/AirportSelect';
import { FlightNavigationBoard } from '../components/FlightNavigationBoard';
import { FlightListSkeleton } from '../components/SkeletonCards';
import { TravelerPass } from '../components/TravelerPass';
import { TripTracker } from '../components/TripTracker';
import { findAirportByIata } from '../data/airports';
import { formatBookingMoney, rankBookingOffersBySlider } from '../lib/bookingRanking';
import { formatPlainDate, formatPlainTime } from '../lib/dateFormat';
import { toUserErrorMessage } from '../lib/errors';
import {
  buildNavigationPlanFromOffer,
  PreviewStageOverride,
} from '../lib/flightNavigation';
import { triggerHaptic } from '../lib/haptics';
import { useI18n } from '../lib/i18n';
import { formatMinutesAsDuration } from '../lib/rulesEngine';
import {
  BookingClientError,
  confirmTestBookingApi,
  getBookingProviderInfoApi,
  searchBookingFlightsApi,
} from '../services/bookingService';
import {
  BookingConfirmation,
  BookingFlightOffer,
  BookingOrderSummary,
  BookingProviderInfo,
  MealPreference,
  SavedTraveler,
  SeatPreference,
  TripBookingSummary,
} from '../types/booking';
import { Airport, Bout, CabinClass, UserSettings } from '../types/flightClub';

export interface SaveBookedFlightInput {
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
  bookingSummary: TripBookingSummary;
}

interface BookingPageProps {
  settings: UserSettings;
  defaultName?: string;
  defaultEmail?: string;
  initialFromIata?: string;
  initialToIata?: string;
  initialDate?: string;
  initialTravelers?: number;
  initialTravelerId?: string;
  rebookFromBout?: Bout | null;
  autoSearch?: boolean;
  onBack: () => void;
  onSaveTravelerProfile: (traveler: SavedTraveler) => void;
  onSaveOrderSummary?: (order: BookingOrderSummary) => void;
  onCompleteBooking: (flightData: SaveBookedFlightInput) => Bout;
  onOpenTrip: (boutId: string) => void;
  onGoToTrips: () => void;
}

type BookingStep = 1 | 2 | 3 | 4;

const SEAT_OPTIONS: { value: SeatPreference; label: string }[] = [
  { value: 'any', label: 'Any seat' },
  { value: 'window', label: 'Window seat' },
  { value: 'aisle', label: 'Aisle seat' },
  { value: 'extra_legroom', label: 'Extra legroom' },
];

const MEAL_OPTIONS: { value: MealPreference; label: string }[] = [
  { value: 'standard', label: 'Standard meal' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'halal', label: 'Halal' },
  { value: 'jain', label: 'Jain' },
  { value: 'gluten_free', label: 'Gluten-free' },
];

export const BookingPage: React.FC<BookingPageProps> = ({
  settings,
  defaultName = '',
  defaultEmail = '',
  initialFromIata,
  initialToIata,
  initialDate,
  initialTravelers,
  initialTravelerId,
  rebookFromBout = null,
  autoSearch = false,
  onBack,
  onSaveTravelerProfile,
  onSaveOrderSummary,
  onCompleteBooking,
  onOpenTrip,
  onGoToTrips,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const { t } = useI18n();

  const savedTravelersList = useMemo<SavedTraveler[]>(() => {
    if (settings.savedTravelers && settings.savedTravelers.length > 0) {
      return settings.savedTravelers;
    }
    return settings.savedTraveler ? [settings.savedTraveler] : [];
  }, [settings.savedTraveler, settings.savedTravelers]);

  const matchedInitialTraveler = useMemo(() => {
    if (initialTravelerId) {
      const match = savedTravelersList.find((tr) => tr.id === initialTravelerId);
      if (match) return match;
    }
    return savedTravelersList[0] || settings.savedTraveler;
  }, [initialTravelerId, savedTravelersList, settings.savedTraveler]);

  const homeAirport = useMemo(
    () =>
      findAirportByIata(
        initialFromIata ||
          matchedInitialTraveler?.usualOriginIata ||
          settings.homeAirportIata ||
          'LHR'
      ) || findAirportByIata('LHR')!,
    [initialFromIata, matchedInitialTraveler?.usualOriginIata, settings.homeAirportIata]
  );

  const defaultDestAirport = useMemo(() => {
    const targetTo = initialToIata || matchedInitialTraveler?.usualDestinationIata;
    if (targetTo) {
      const explicit = findAirportByIata(targetTo);
      if (explicit && explicit.iata !== homeAirport.iata) return explicit;
    }
    if (homeAirport.iata === 'JFK') return findAirportByIata('LHR')!;
    if (homeAirport.iata === 'DEL') return findAirportByIata('BOM')!;
    return findAirportByIata('JFK')!;
  }, [initialToIata, matchedInitialTraveler?.usualDestinationIata, homeAirport.iata]);

  const defaultDate = useMemo(() => {
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      return initialDate;
    }
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  }, [initialDate]);

  // Step & query state
  const [step, setStep] = useState<BookingStep>(1);
  const [origin, setOrigin] = useState<Airport>(homeAirport);
  const [destination, setDestination] = useState<Airport>(defaultDestAirport);
  const [date, setDate] = useState<string>(defaultDate);
  const [travelers, setTravelers] = useState<number>(
    Math.max(1, Math.min(9, initialTravelers || 1))
  );
  const [searchValidationError, setSearchValidationError] = useState('');

  // Step 2 results state
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [expiredNotice, setExpiredNotice] = useState<string | null>(null);
  const [offers, setOffers] = useState<BookingFlightOffer[]>([]);
  const [providerInfo, setProviderInfo] = useState<BookingProviderInfo | null>(
    null
  );
  const [calmWeight, setCalmWeight] = useState<number>(50);
  const [openWhyIds, setOpenWhyIds] = useState<Record<string, boolean>>({});
  const [openPriceIds, setOpenPriceIds] = useState<Record<string, boolean>>({});
  const [openRouteIds, setOpenRouteIds] = useState<Record<string, boolean>>({});
  const [previewStageByOfferId, setPreviewStageByOfferId] = useState<
    Record<string, PreviewStageOverride>
  >({});
  const [showStage2Info, setShowStage2Info] = useState(false);

  // Step 3 traveler details state
  const [selectedOffer, setSelectedOffer] = useState<BookingFlightOffer | null>(
    null
  );

  const [fullName, setFullName] = useState(
    matchedInitialTraveler?.fullName || defaultName || ''
  );
  const [dateOfBirth, setDateOfBirth] = useState(
    matchedInitialTraveler?.dateOfBirth || ''
  );
  const [email, setEmail] = useState(
    matchedInitialTraveler?.email || defaultEmail || ''
  );
  const [phone, setPhone] = useState(matchedInitialTraveler?.phone || '');
  const [seatPreference, setSeatPreference] = useState<SeatPreference>(
    matchedInitialTraveler?.seatPreference || 'any'
  );
  const [mealPreference, setMealPreference] = useState<MealPreference>(
    matchedInitialTraveler?.mealPreference || 'standard'
  );
  const [addCheckedBag, setAddCheckedBag] = useState<boolean>(
    matchedInitialTraveler?.bagPreference === 'one_checked_bag'
  );
  const [saveDetailsForNextTime, setSaveDetailsForNextTime] = useState(true);
  const [detailsError, setDetailsError] = useState('');
  const [priceChangedPrompt, setPriceChangedPrompt] = useState<{
    previousTotal: number;
    updatedTotal: number;
    updatedOffer?: BookingFlightOffer | null;
    message: string;
  } | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  // Step 4 confirmation state
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(
    null
  );
  const [bookedBout, setBookedBout] = useState<Bout | null>(null);

  const autoSearchRanRef = useRef(false);

  useEffect(() => {
    let active = true;
    getBookingProviderInfoApi()
      .then((info) => {
        if (active) setProviderInfo(info);
      })
      .catch(() => {
        // fallback stays null until search completes
      });
    return () => {
      active = false;
    };
  }, []);

  const runFlightSearch = useCallback(
    async (
      fromAirport: Airport,
      toAirport: Airport,
      travelDate: string,
      pax: number
    ) => {
      if (fromAirport.iata === toAirport.iata) {
        setSearchValidationError(
          'Your departure and arrival airports are the same. Please pick a different destination.'
        );
        return;
      }
      if (!travelDate) {
        setSearchValidationError('Please choose a departure date.');
        return;
      }
      setSearchValidationError('');
      setSearchError(null);
      setIsSearching(true);
      setStep(2);

      try {
        const res = await searchBookingFlightsApi({
          originIata: fromAirport.iata,
          destinationIata: toAirport.iata,
          date: travelDate,
          travelers: pax,
        });
        setOffers(res.offers);
        setProviderInfo(res.providerInfo);
      } catch (err) {
        setSearchError(toUserErrorMessage(err));
      } finally {
        setIsSearching(false);
      }
    },
    []
  );

  useEffect(() => {
    if (autoSearch && !autoSearchRanRef.current) {
      autoSearchRanRef.current = true;
      void runFlightSearch(origin, destination, date, travelers);
    }
  }, [autoSearch, date, destination, origin, runFlightSearch, travelers]);

  const rankedOffers = useMemo(
    () => rankBookingOffersBySlider(offers, calmWeight),
    [offers, calmWeight]
  );

  const sliderMoodLabel =
    calmWeight <= 25
      ? t.slider.cheapest
      : calmWeight >= 75
        ? t.slider.calmest
        : t.slider.balanced;

  const handleSliderChange = (nextVal: number) => {
    setCalmWeight(nextVal);
    triggerHaptic('light');
  };

  const handleSwapAirports = () => {
    triggerHaptic('light');
    const prevOrig = origin;
    setOrigin(destination);
    setDestination(prevOrig);
    setSearchValidationError('');
  };

  const handlePickFlight = (offer: BookingFlightOffer) => {
    triggerHaptic('medium');
    setSelectedOffer(offer);
    setDetailsError('');
    setPriceChangedPrompt(null);
    setExpiredNotice(null);
    if (offer.included.checkedBagIncluded) {
      setAddCheckedBag(false);
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUseSavedTraveler = (travelerToApply: SavedTraveler) => {
    triggerHaptic('light');
    setFullName(travelerToApply.fullName);
    setDateOfBirth(travelerToApply.dateOfBirth || '');
    setEmail(travelerToApply.email);
    setPhone(travelerToApply.phone || '');
    setSeatPreference(travelerToApply.seatPreference || 'any');
    setMealPreference(travelerToApply.mealPreference || 'standard');
    setAddCheckedBag(
      !selectedOffer?.included.checkedBagIncluded &&
        travelerToApply.bagPreference === 'one_checked_bag'
    );
    setDetailsError('');
  };

  const bagFeeTotal = useMemo(() => {
    if (!selectedOffer) return 0;
    if (selectedOffer.included.checkedBagIncluded) return 0;
    return addCheckedBag ? selectedOffer.checkedBagFeePerPerson * travelers : 0;
  }, [addCheckedBag, selectedOffer, travelers]);

  const finalTotalPaid = useMemo(() => {
    if (!selectedOffer) return 0;
    return selectedOffer.totalForAllTravelers + bagFeeTotal;
  }, [bagFeeTotal, selectedOffer]);

  const submitBookingOrder = async (options?: {
    confirmNewPrice?: boolean;
    overrideOffer?: BookingFlightOffer;
  }) => {
    const targetOffer = options?.overrideOffer || selectedOffer;
    if (!targetOffer) return;

    const cleanName = fullName.trim();
    const cleanDob = dateOfBirth.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      setDetailsError('Please enter the traveler’s full name as written on their ID.');
      return;
    }
    if (!cleanDob || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDob)) {
      setDetailsError('Please enter the traveler’s date of birth.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setDetailsError('Please enter a valid email address.');
      return;
    }
    if (cleanPhone.length < 6) {
      setDetailsError('Please enter a mobile phone number for flight updates.');
      return;
    }

    setDetailsError('');
    setIsConfirming(true);
    triggerHaptic('medium');

    const travelerPayload: SavedTraveler = {
      id: matchedInitialTraveler?.id || 'traveler-primary',
      relationLabel: matchedInitialTraveler?.relationLabel || 'Primary',
      fullName: cleanName,
      dateOfBirth: cleanDob,
      email: cleanEmail,
      phone: cleanPhone,
      homeAirportIata: settings.homeAirportIata || targetOffer.origin.iata,
      usualOriginIata: targetOffer.origin.iata,
      usualDestinationIata: targetOffer.destination.iata,
      seatPreference,
      mealPreference,
      bagPreference:
        addCheckedBag || targetOffer.included.checkedBagIncluded
          ? 'one_checked_bag'
          : 'carry_on_only',
    };

    try {
      const confirmed = await confirmTestBookingApi({
        offerId: targetOffer.id,
        offer: targetOffer,
        travelers,
        traveler: travelerPayload,
        addCheckedBag,
        confirmNewPrice: Boolean(options?.confirmNewPrice),
        expectedTotalAmount: targetOffer.totalForAllTravelers,
      });

      if (saveDetailsForNextTime) {
        onSaveTravelerProfile(travelerPayload);
      }

      const savedBout = onCompleteBooking({
        airline: targetOffer.airline,
        airlineCode: targetOffer.airlineCode,
        flightNumber: targetOffer.flightNumber,
        date: targetOffer.date,
        scheduledDeparture: targetOffer.departureTime,
        scheduledArrival: targetOffer.arrivalTime,
        origin: targetOffer.origin,
        destination: targetOffer.destination,
        bookingReference: confirmed.confirmationCode,
        cabinClass: 'Economy',
        passengers: travelers,
        passengerName: cleanName,
        passengerEmail: cleanEmail,
        bookingSummary: confirmed.bookingSummary,
      });

      if (onSaveOrderSummary) {
        onSaveOrderSummary({
          id: confirmed.orderId,
          orderId: confirmed.orderId,
          provider: confirmed.provider,
          mode: confirmed.mode,
          flightNumber: targetOffer.flightNumber,
          airline: targetOffer.airline,
          originIata: targetOffer.origin.iata,
          destinationIata: targetOffer.destination.iata,
          date: targetOffer.date,
          departureTime: targetOffer.departureTime,
          arrivalTime: targetOffer.arrivalTime,
          bookingReference: confirmed.confirmationCode,
          totalAmount: confirmed.bookingSummary.totalPaid,
          currency: confirmed.bookingSummary.currency,
          status: 'confirmed',
          isTestOrder: confirmed.bookingSummary.isTestBooking,
          tripId: savedBout.id,
          createdAt: confirmed.bookingSummary.bookedAt,
          updatedAt: confirmed.bookingSummary.bookedAt,
        });
      }

      triggerHaptic('success');
      setPriceChangedPrompt(null);
      setConfirmation(confirmed);
      setBookedBout(savedBout);
      setStep(4);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof BookingClientError && err.code === 'OFFER_EXPIRED') {
        setPriceChangedPrompt(null);
        setExpiredNotice(
          'That flight price just expired while waiting. We refreshed the latest flights for you below.'
        );
        await runFlightSearch(origin, destination, date, travelers);
        return;
      }

      if (err instanceof BookingClientError && err.code === 'PRICE_CHANGED') {
        setPriceChangedPrompt({
          previousTotal: err.previousTotal ?? finalTotalPaid,
          updatedTotal: err.updatedTotal ?? finalTotalPaid,
          updatedOffer: err.updatedOffer,
          message:
            err.message ||
            'The airline changed the price slightly. Review the new total below to confirm.',
        });
        return;
      }

      setDetailsError(toUserErrorMessage(err));
    } finally {
      setIsConfirming(false);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitBookingOrder();
  };

  const stepsMeta: { num: BookingStep; label: string }[] = [
    { num: 1, label: 'Where & when' },
    { num: 2, label: 'Pick a flight' },
    { num: 3, label: 'Your details' },
    { num: 4, label: 'Done' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* Top Navigation & Header */}
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            if (step === 2 && !rebookFromBout) {
              setStep(1);
            } else if (step === 3) {
              setStep(2);
            } else {
              onBack();
            }
          }}
          className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>
            {step === 3
              ? 'Back to flight results'
              : step === 2 && !rebookFromBout
                ? 'Back to search'
                : 'Back'}
          </span>
        </button>

        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
            {rebookFromBout
              ? 'Find a new flight'
              : 'Book a flight, step by step'}
          </h1>
          <p className="text-base text-[var(--fc-muted)] mt-1">
            Plain words, full prices up front, and instant delay protection once you book.
          </p>
        </div>

        {/* 4-Step Progress Strip */}
        <nav aria-label="Booking steps" className="grid grid-cols-4 gap-2 pt-1">
          {stepsMeta.map((item) => {
            const isActive = step === item.num;
            const isComplete = step > item.num;
            const canClickBack = isComplete && item.num < 4 && step < 4;
            return (
              <button
                key={item.num}
                type="button"
                disabled={!canClickBack}
                onClick={() => {
                  if (canClickBack) {
                    triggerHaptic('light');
                    setStep(item.num);
                  }
                }}
                aria-current={isActive ? 'step' : undefined}
                className={`min-h-[48px] px-2 sm:px-3 py-2 rounded-xl border text-left transition-colors ${
                  isActive
                    ? 'bg-[var(--fc-tint-bg)] border-2 border-[var(--fc-primary)] text-[var(--fc-text)]'
                    : isComplete
                      ? 'bg-[var(--fc-success-bg)] border-[var(--fc-success-border)] text-[var(--fc-text)] hover:opacity-90'
                      : 'bg-[var(--fc-surface)] border-[var(--fc-border)] text-[var(--fc-muted)] opacity-80'
                }`}
              >
                <div className="text-xs font-mono font-bold">
                  {isComplete ? 'Done' : `Step ${item.num}`}
                </div>
                <div className="text-sm font-bold truncate">{item.label}</div>
              </button>
            );
          })}
        </nav>

        {providerInfo && (providerInfo.bookingDataMode === 'test' || providerInfo.isTestMode) && (
          <div
            role="status"
            className="p-4 rounded-2xl bg-[var(--fc-warning-bg)] border border-[var(--fc-warning-border)] flex items-center gap-3 text-base font-bold text-[var(--fc-warning)]"
          >
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Test mode: prices and tickets are not real.</span>
          </div>
        )}

        {rebookFromBout && step < 4 && (
          <div className="p-4 rounded-2xl bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[var(--fc-primary)]">
                Rebooking help for {rebookFromBout.flightNumber}
              </div>
              <p className="text-sm text-[var(--fc-text)]">
                Your trip {rebookFromBout.origin.city} ({rebookFromBout.origin.iata}) to{' '}
                {rebookFromBout.destination.city} ({rebookFromBout.destination.iata}) is
                already filled in below.
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--fc-muted)]">
              Original flight stays saved until you replace it
            </span>
          </div>
        )}
      </div>

      {/* SCREEN 1: WHERE AND WHEN */}
      {step === 1 && (
        <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-7 space-y-6 shadow-sm">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-[var(--fc-text)]">
              Where and when are you flying?
            </h2>
            <p className="text-base text-[var(--fc-muted)]">
              Just four quick choices. We will ask for names later, only after you pick a flight.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              triggerHaptic('medium');
              void runFlightSearch(origin, destination, date, travelers);
            }}
            className="space-y-5"
          >
            {/* From + Swap + To */}
            <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
              <div className="md:col-span-5">
                <AirportSelect
                  id="book-origin-airport"
                  label="Flying from"
                  value={origin}
                  onChange={(a) => {
                    setOrigin(a);
                    setSearchValidationError('');
                  }}
                />
              </div>

              <div className="md:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={handleSwapAirports}
                  aria-label="Swap departure and arrival airports"
                  title="Swap airports"
                  className="min-h-[48px] min-w-[48px] px-3 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:border-[var(--fc-primary)] text-[var(--fc-text)] inline-flex items-center justify-center"
                >
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="md:col-span-5">
                <AirportSelect
                  id="book-destination-airport"
                  label="Flying to"
                  value={destination}
                  onChange={(a) => {
                    setDestination(a);
                    setSearchValidationError('');
                  }}
                />
              </div>
            </div>

            {/* Date + Travelers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="book-departure-date"
                  className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                >
                  Departure date
                </label>
                <div className="relative">
                  <Calendar
                    className="w-4 h-4 text-[var(--fc-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="book-departure-date"
                    type="date"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setSearchValidationError('');
                    }}
                    className="w-full min-h-[52px] pl-10 pr-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                  />
                </div>
              </div>

              <div>
                <span
                  id="book-travelers-label"
                  className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                >
                  Number of travelers
                </span>
                <div
                  role="group"
                  aria-labelledby="book-travelers-label"
                  className="min-h-[52px] px-3 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    aria-label="Fewer travelers"
                    disabled={travelers <= 1}
                    onClick={() => {
                      triggerHaptic('light');
                      setTravelers((n) => Math.max(1, n - 1));
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--fc-border)] bg-[var(--fc-surface)] disabled:opacity-40 flex items-center justify-center text-[var(--fc-text)]"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div className="flex items-center gap-2 text-base font-bold text-[var(--fc-text)] tabular-nums">
                    <Users className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                    <span>
                      {travelers} {travelers === 1 ? 'traveler' : 'travelers'}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="More travelers"
                    disabled={travelers >= 9}
                    onClick={() => {
                      triggerHaptic('light');
                      setTravelers((n) => Math.min(9, n + 1));
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--fc-border)] bg-[var(--fc-surface)] disabled:opacity-40 flex items-center justify-center text-[var(--fc-text)]"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {searchValidationError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-base font-medium text-[var(--fc-danger)]"
              >
                {searchValidationError}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[var(--fc-muted)]">
                All prices shown next include taxes and airport fees.
              </p>
              <button
                type="submit"
                className="w-full sm:w-auto min-h-[52px] px-7 py-3 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center justify-center gap-2 shadow-sm"
              >
                <span>Find flights</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      )}

      {/* SCREEN 2: PICK A FLIGHT */}
      {step === 2 && (
        <section className="space-y-5">
          {/* Route Bar */}
          <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div>
              <div className="text-xl font-bold text-[var(--fc-text)]">
                {origin.city} ({origin.iata}) → {destination.city} ({destination.iata})
              </div>
              <p className="text-sm text-[var(--fc-muted)] mt-0.5">
                {formatPlainDate(date)} · {travelers}{' '}
                {travelers === 1 ? 'traveler' : 'travelers'} · No surprise fees
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setStep(1);
                }}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-sm font-semibold text-[var(--fc-text)]"
              >
                Change route or date
              </button>
              <button
                type="button"
                disabled={isSearching}
                onClick={() => void runFlightSearch(origin, destination, date, travelers)}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isSearching ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* SIGNATURE FEATURE: Cheapest vs. calmest slider */}
          {!isSearching && rankedOffers.length > 0 && (
            <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-3 shadow-sm">
              <div className="p-4 sm:p-5 rounded-2xl bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label
                      htmlFor="fc-booking-calm-slider"
                      className="text-base font-bold text-[var(--fc-text)] block"
                    >
                      {t.slider.title}
                    </label>
                    <p className="text-sm text-[var(--fc-muted)]">
                      {t.slider.subtitle}
                    </p>
                  </div>
                  <span
                    className="px-3 py-1.5 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] text-sm font-bold text-[var(--fc-primary)] tabular-nums"
                    aria-live="polite"
                  >
                    {sliderMoodLabel} ({calmWeight}%)
                  </span>
                </div>

                <div className="space-y-2 pt-1">
                  <input
                    id="fc-booking-calm-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={calmWeight}
                    aria-label={t.slider.title}
                    aria-valuetext={`${sliderMoodLabel}, ${calmWeight} out of 100`}
                    onChange={(e) => handleSliderChange(Number(e.target.value))}
                    className="w-full h-3.5 accent-[var(--fc-primary)] cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSliderChange(0)}
                      className={`min-h-[48px] px-3 py-1 rounded-lg ${
                        calmWeight <= 25
                          ? 'text-[var(--fc-primary)] font-bold underline'
                          : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                      }`}
                    >
                      {t.slider.cheapest}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSliderChange(50)}
                      className={`min-h-[48px] px-3 py-1 rounded-lg ${
                        calmWeight > 25 && calmWeight < 75
                          ? 'text-[var(--fc-primary)] font-bold underline'
                          : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                      }`}
                    >
                      {t.slider.balanced}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSliderChange(100)}
                      className={`min-h-[48px] px-3 py-1 rounded-lg ${
                        calmWeight >= 75
                          ? 'text-[var(--fc-primary)] font-bold underline'
                          : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                      }`}
                    >
                      {t.slider.calmest}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--fc-muted)]">
                <span className="font-medium text-[var(--fc-text)]">
                  The price you see is the full price with taxes and fees. No surprise fees.
                </span>
                {providerInfo && (
                  <span className="text-xs font-medium">
                    {providerInfo.providerLabel}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Auto-refreshed notice if previous offer expired */}
          {expiredNotice && (
            <div
              role="status"
              className="p-4 rounded-2xl bg-[var(--fc-warning-bg)] border border-[var(--fc-warning-border)] text-base font-medium text-[var(--fc-warning)]"
            >
              {expiredNotice}
            </div>
          )}

          {/* Loading Skeleton */}
          {isSearching && (
            <FlightListSkeleton count={4} label="Searching flights for your route" />
          )}

          {/* Error State */}
          {searchError && !isSearching && (
            <div
              role="alert"
              className="p-5 rounded-2xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-base font-medium text-[var(--fc-danger)]">
                {searchError}
              </p>
              <button
                type="button"
                onClick={() => void runFlightSearch(origin, destination, date, travelers)}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-danger-border)] text-sm font-bold text-[var(--fc-danger)]"
              >
                Try again
              </button>
            </div>
          )}

          {/* Flight Offer Cards */}
          {!isSearching && !searchError && rankedOffers.length > 0 && (
            <div className="space-y-4">
              {rankedOffers.map((offer, idx) => {
                const isWhyOpen = Boolean(openWhyIds[offer.id]);
                const isPriceOpen = Boolean(openPriceIds[offer.id]);
                const isRouteOpen = Boolean(openRouteIds[offer.id]);
                const calmTone =
                  offer.calmScore >= 80
                    ? 'text-[var(--fc-success)] bg-[var(--fc-success-bg)] border-[var(--fc-success-border)]'
                    : offer.calmScore >= 60
                      ? 'text-[var(--fc-primary)] bg-[var(--fc-tint-bg)] border-[var(--fc-tint-border)]'
                      : 'text-[var(--fc-warning)] bg-[var(--fc-warning-bg)] border-[var(--fc-warning-border)]';

                return (
                  <motion.article
                    key={offer.id}
                    layout={!reducedMotion}
                    transition={
                      reducedMotion
                        ? { duration: 0.1 }
                        : { type: 'spring', stiffness: 320, damping: 28 }
                    }
                    className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--fc-muted)]">
                          <span className="font-mono font-bold text-[var(--fc-text)]">
                            #{idx + 1}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-bold text-[var(--fc-primary)]">
                            {offer.flightNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--fc-text)]">
                            {offer.airline}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[var(--fc-text)]">
                            {offer.plainFareLabel}
                          </span>
                        </div>

                        <div className="text-xl sm:text-2xl font-bold text-[var(--fc-text)]">
                          {formatPlainTime(offer.departureTime)} to{' '}
                          {formatPlainTime(offer.arrivalTime)}
                          <span className="text-base font-normal text-[var(--fc-muted)] block sm:inline sm:ml-2.5 mt-0.5 sm:mt-0">
                            ({formatMinutesAsDuration(offer.durationMinutes)} ·{' '}
                            {offer.stops === 0
                              ? 'Direct'
                              : `${offer.stops} stop in ${offer.stopAirports.join(', ')}`}
                            )
                          </span>
                        </div>

                        {/* Plain-language reliability line */}
                        <p className="text-base font-medium text-[var(--fc-text)]">
                          {offer.plainReliabilityLine}
                        </p>

                        {/* What's included line */}
                        <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--fc-text)] bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl px-3.5 py-2.5">
                          <span className="font-bold text-[var(--fc-muted)]">
                            What’s included:
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Luggage className="w-4 h-4 text-[var(--fc-primary)] shrink-0" aria-hidden="true" />
                            <span>{offer.included.bagLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Utensils className="w-4 h-4 text-[var(--fc-primary)] shrink-0" aria-hidden="true" />
                            <span>{offer.included.mealsLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Briefcase className="w-4 h-4 text-[var(--fc-primary)] shrink-0" aria-hidden="true" />
                            <span>{offer.included.changesLabel}</span>
                          </span>
                        </div>
                      </div>

                      {/* Price & Calm Score Column */}
                      <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-[var(--fc-border)]">
                        <div className="md:text-right">
                          <div className="font-mono text-2xl sm:text-3xl font-bold text-[var(--fc-text)] tabular-nums">
                            {formatBookingMoney(offer.totalForAllTravelers, offer.currency)}
                          </div>
                          <div className="text-xs font-medium text-[var(--fc-muted)]">
                            {travelers > 1
                              ? `${formatBookingMoney(offer.totalPerPerson, offer.currency)} each · includes taxes`
                              : 'Full price, taxes included'}
                          </div>
                          <div className="text-xs font-medium text-[var(--fc-muted)] mt-0.5">
                            {offer.seatsLeftLabel}
                          </div>
                        </div>

                        <div
                          className={`px-3 py-1.5 rounded-xl border text-sm font-bold ${calmTone}`}
                        >
                          {t.slider.calmScoreLabel}{' '}
                          {!offer.onTimeDataAvailable && (
                            <span className="text-xs font-semibold opacity-90">
                              (estimated)
                            </span>
                          )}
                          :{' '}
                          <span className="font-mono tabular-nums">
                            {offer.calmScore}/100
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Trust & Booking Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--fc-border)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={isWhyOpen}
                          onClick={() =>
                            setOpenWhyIds((p) => ({ ...p, [offer.id]: !p[offer.id] }))
                          }
                          className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
                        >
                          <HelpCircle className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                          <span>{t.slider.whyOptionButton}</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              isWhyOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          aria-expanded={isPriceOpen}
                          onClick={() =>
                            setOpenPriceIds((p) => ({
                              ...p,
                              [offer.id]: !p[offer.id],
                            }))
                          }
                          className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
                        >
                          <Receipt className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                          <span>{t.slider.priceBreakdownButton}</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              isPriceOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          aria-expanded={isRouteOpen}
                          onClick={() => {
                            triggerHaptic('light');
                            setOpenRouteIds((p) => ({
                              ...p,
                              [offer.id]: !p[offer.id],
                            }));
                          }}
                          className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
                        >
                          <Compass className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                          <span>Terminals &amp; transit</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              isRouteOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                        <a
                          href={offer.externalBookingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm font-bold text-[var(--fc-text)] inline-flex items-center justify-center gap-1.5"
                        >
                          <span>Book this</span>
                          <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        </a>

                        <button
                          type="button"
                          onClick={() => handlePickFlight(offer)}
                          className="min-h-[48px] px-5 py-2 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <span>Pick this flight</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Tap-to-open Why this option */}
                    {isWhyOpen && (
                      <div className="p-4 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-sm text-[var(--fc-text)] leading-relaxed">
                        <div className="font-bold mb-1">Why this option?</div>
                        <p>{offer.whyThisOption}</p>
                      </div>
                    )}

                    {/* Tap-to-open Clear Price Breakdown */}
                    {isPriceOpen && (
                      <div className="p-4 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-sm space-y-1.5">
                        <div className="font-bold text-[var(--fc-text)] mb-1">
                          Price breakdown ({travelers}{' '}
                          {travelers === 1 ? 'traveler' : 'travelers'})
                        </div>
                        <div className="flex justify-between gap-3 text-[var(--fc-muted)]">
                          <span>Flight seat fare</span>
                          <span className="font-mono font-semibold text-[var(--fc-text)] tabular-nums">
                            {formatBookingMoney(
                              offer.baseFarePerPerson * travelers,
                              offer.currency
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between gap-3 text-[var(--fc-muted)]">
                          <span>Airport taxes &amp; carrier fees</span>
                          <span className="font-mono font-semibold text-[var(--fc-text)] tabular-nums">
                            {formatBookingMoney(
                              offer.taxesAndFeesPerPerson * travelers,
                              offer.currency
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between gap-3 text-[var(--fc-muted)]">
                          <span>Optional checked bag (if added later)</span>
                          <span className="font-mono font-semibold text-[var(--fc-text)] tabular-nums">
                            {offer.included.checkedBagIncluded
                              ? 'Included free'
                              : `+${formatBookingMoney(
                                  offer.checkedBagFeePerPerson,
                                  offer.currency
                                )} per person`}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[var(--fc-border)] flex justify-between gap-3 font-bold text-base text-[var(--fc-text)]">
                          <span>Price you pay today</span>
                          <span className="font-mono tabular-nums">
                            {formatBookingMoney(offer.totalForAllTravelers, offer.currency)}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Tap-to-open Chalo / Where's My Train style route, terminals & transit guide */}
                    {isRouteOpen && (
                      <div className="pt-1">
                        <FlightNavigationBoard
                          compact
                          plan={buildNavigationPlanFromOffer(
                            offer,
                            previewStageByOfferId[offer.id] || 'auto'
                          )}
                          previewStage={previewStageByOfferId[offer.id] || 'auto'}
                          onChangePreviewStage={(nextStage) =>
                            setPreviewStageByOfferId((prev) => ({
                              ...prev,
                              [offer.id]: nextStage,
                            }))
                          }
                        />
                      </div>
                    )}
                  </motion.article>
                );
              })}

              {/* Quiet Stage 1 / Stage 2 Provider Note */}
              {providerInfo && (
                <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-4 sm:p-5 space-y-2 text-sm text-[var(--fc-muted)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Stage 1 test availability is active. Use{' '}
                      <strong className="text-[var(--fc-text)]">Pick this flight</strong>{' '}
                      to test the full booking flow, or{' '}
                      <strong className="text-[var(--fc-text)]">Book this</strong> to open the
                      airline search prefilled.
                    </span>
                    <button
                      type="button"
                      aria-expanded={showStage2Info}
                      onClick={() => setShowStage2Info((v) => !v)}
                      className="min-h-[44px] px-3 py-1 rounded-lg border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-xs font-bold text-[var(--fc-text)]"
                    >
                      {showStage2Info ? 'Hide live API note' : 'Stage 2 live API note'}
                    </button>
                  </div>
                  {showStage2Info && (
                    <p className="pt-2 border-t border-[var(--fc-border)] text-sm text-[var(--fc-text)] leading-relaxed">
                      {providerInfo.indiaAndUpiGuidance}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* SCREEN 3: YOUR DETAILS */}
      {step === 3 && selectedOffer && (
        <section className="space-y-6">
          {/* Selected Flight Summary */}
          <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--fc-muted)]">
                <span className="font-mono font-bold text-[var(--fc-primary)]">
                  {selectedOffer.flightNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedOffer.airline}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedOffer.plainFareLabel}</span>
              </div>
              <div className="text-xl font-bold text-[var(--fc-text)]">
                {selectedOffer.origin.city} ({selectedOffer.origin.iata}) →{' '}
                {selectedOffer.destination.city} ({selectedOffer.destination.iata})
              </div>
              <div className="text-sm text-[var(--fc-muted)]">
                {formatPlainDate(selectedOffer.date)} ·{' '}
                {formatPlainTime(selectedOffer.departureTime)} to{' '}
                {formatPlainTime(selectedOffer.arrivalTime)} ·{' '}
                {formatMinutesAsDuration(selectedOffer.durationMinutes)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setStep(2);
              }}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-sm font-semibold text-[var(--fc-text)]"
            >
              Choose a different flight
            </button>
          </div>

          {/* One-Tap Family Traveler Passes Card */}
          {savedTravelersList.length > 0 && (
            <div className="bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-start gap-3">
                <UserCheck
                  className="w-5 h-5 text-[var(--fc-primary)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-base font-bold text-[var(--fc-text)]">
                    Tap a saved Traveler Pass to fill details in one tap
                  </div>
                  <p className="text-sm text-[var(--fc-muted)]">
                    Includes seat, meal, and bag preferences. Never stores card or ID numbers.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {savedTravelersList.map((member, idx) => (
                  <button
                    key={member.id || idx}
                    type="button"
                    onClick={() => handleUseSavedTraveler(member)}
                    className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-sm font-bold inline-flex items-center gap-2"
                  >
                    <span>
                      Use {member.fullName || `Traveler ${idx + 1}`}
                      {member.relationLabel ? ` (${member.relationLabel})` : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Traveler Form + Full Price */}
          <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
              <h2 className="text-2xl font-bold text-[var(--fc-text)]">
                Your details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="book-traveler-name"
                    className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                  >
                    Full name (as on passport or photo ID)
                  </label>
                  <input
                    id="book-traveler-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="For example, Asha Kulkarni"
                    className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="book-traveler-dob"
                    className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                  >
                    Date of birth (required by airlines)
                  </label>
                  <input
                    id="book-traveler-dob"
                    type="date"
                    required
                    max={new Date().toISOString().slice(0, 10)}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="book-traveler-email"
                    className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                  >
                    Email address (for ticket &amp; alerts)
                  </label>
                  <input
                    id="book-traveler-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="book-traveler-phone"
                    className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                  >
                    Mobile phone (for gate alerts)
                  </label>
                  <input
                    id="book-traveler-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="For example, +91 98765 43210"
                    className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                  />
                </div>
              </div>

              {/* Seat Preference */}
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[var(--fc-text)]">
                  Seat preference
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {SEAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setSeatPreference(opt.value);
                      }}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-sm font-bold transition-colors ${
                        seatPreference === opt.value
                          ? 'bg-[var(--fc-tint-bg)] border-2 border-[var(--fc-primary)] text-[var(--fc-primary)]'
                          : 'bg-[var(--fc-surface-alt)] border-[var(--fc-border)] text-[var(--fc-text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Meal Preference */}
              <div className="space-y-2">
                <label
                  htmlFor="book-meal-preference"
                  className="block text-sm font-semibold text-[var(--fc-text)]"
                >
                  Meal preference
                </label>
                <select
                  id="book-meal-preference"
                  value={mealPreference}
                  onChange={(e) => setMealPreference(e.target.value as MealPreference)}
                  className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                >
                  {MEAL_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Checked Bag Option */}
              <div className="p-4 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 font-bold text-base text-[var(--fc-text)]">
                    <Luggage className="w-5 h-5 text-[var(--fc-primary)]" aria-hidden="true" />
                    <span>Checked suitcase</span>
                  </div>
                  {selectedOffer.included.checkedBagIncluded ? (
                    <span className="text-sm font-bold text-[var(--fc-success)]">
                      Already included free
                    </span>
                  ) : (
                    <span className="font-mono text-sm font-bold text-[var(--fc-text)]">
                      +{formatBookingMoney(
                        selectedOffer.checkedBagFeePerPerson * travelers,
                        selectedOffer.currency
                      )}
                    </span>
                  )}
                </div>

                {!selectedOffer.included.checkedBagIncluded && (
                  <label className="min-h-[48px] flex items-center gap-3 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={addCheckedBag}
                      onChange={(e) => {
                        triggerHaptic('light');
                        setAddCheckedBag(e.target.checked);
                      }}
                      className="w-5 h-5 accent-[var(--fc-primary)] shrink-0"
                    />
                    <span className="text-sm font-medium text-[var(--fc-text)]">
                      Add 1 checked bag per traveler ({formatBookingMoney(selectedOffer.checkedBagFeePerPerson, selectedOffer.currency)} each)
                    </span>
                  </label>
                )}
              </div>

              {/* Save Traveler Details Checkbox */}
              <label className="min-h-[48px] flex items-center gap-3 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={saveDetailsForNextTime}
                  onChange={(e) => setSaveDetailsForNextTime(e.target.checked)}
                  className="w-5 h-5 accent-[var(--fc-primary)] shrink-0"
                />
                <span className="text-sm font-semibold text-[var(--fc-text)]">
                  Save to my Traveler Pass so repeat bookings take one tap
                </span>
              </label>

              {/* Price Changed Confirmation Card */}
              {priceChangedPrompt && (
                <div
                  role="alert"
                  className="p-4 sm:p-5 rounded-2xl bg-[var(--fc-warning-bg)] border-2 border-[var(--fc-warning-border)] space-y-3"
                >
                  <div className="font-bold text-base text-[var(--fc-warning)]">
                    The airline updated the price before finishing
                  </div>
                  <p className="text-sm text-[var(--fc-text)]">
                    {priceChangedPrompt.message} Old total:{' '}
                    <span className="font-mono line-through">
                      {formatBookingMoney(priceChangedPrompt.previousTotal, selectedOffer.currency)}
                    </span>{' '}
                    → New total:{' '}
                    <span className="font-mono font-bold">
                      {formatBookingMoney(priceChangedPrompt.updatedTotal, selectedOffer.currency)}
                    </span>
                    .
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isConfirming}
                      onClick={() => {
                        if (priceChangedPrompt.updatedOffer) {
                          setSelectedOffer(priceChangedPrompt.updatedOffer);
                        }
                        void submitBookingOrder({
                          confirmNewPrice: true,
                          overrideOffer: priceChangedPrompt.updatedOffer || selectedOffer,
                        });
                      }}
                      className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--fc-primary)] text-[var(--fc-primary-fg)] text-sm font-bold"
                    >
                      Accept new price &amp; finish booking
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPriceChangedPrompt(null);
                        setStep(2);
                      }}
                      className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] text-sm font-semibold text-[var(--fc-text)]"
                    >
                      Pick another flight
                    </button>
                  </div>
                </div>
              )}

              {detailsError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] space-y-3"
                >
                  <p className="text-base font-medium text-[var(--fc-danger)]">
                    {detailsError}
                  </p>
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 py-1.5 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-danger-border)] text-sm font-bold text-[var(--fc-danger)]"
                  >
                    Try again
                  </button>
                </div>
              )}
            </div>

            {/* Right Column: Full Price Summary + Confirm */}
            <div className="lg:col-span-5 bg-[var(--fc-surface)] border-2 border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm lg:sticky lg:top-20">
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-[var(--fc-text)]">
                  Full price before you pay
                </h3>
                <p className="text-sm text-[var(--fc-muted)]">
                  Taxes and your bag choice are included below.
                </p>
              </div>

              <div className="space-y-2.5 text-sm border-y border-[var(--fc-border)] py-4">
                <div className="flex justify-between gap-3">
                  <span className="text-[var(--fc-muted)]">
                    Seats ({travelers} {travelers === 1 ? 'traveler' : 'travelers'})
                  </span>
                  <span className="font-mono font-semibold text-[var(--fc-text)] tabular-nums">
                    {formatBookingMoney(
                      selectedOffer.baseFarePerPerson * travelers,
                      selectedOffer.currency
                    )}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[var(--fc-muted)]">Taxes &amp; fees</span>
                  <span className="font-mono font-semibold text-[var(--fc-text)] tabular-nums">
                    {formatBookingMoney(
                      selectedOffer.taxesAndFeesPerPerson * travelers,
                      selectedOffer.currency
                    )}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[var(--fc-muted)]">Checked bags</span>
                  <span className="font-mono font-semibold text-[var(--fc-text)] tabular-nums">
                    {selectedOffer.included.checkedBagIncluded
                      ? 'Included ($0)'
                      : addCheckedBag
                        ? formatBookingMoney(bagFeeTotal, selectedOffer.currency)
                        : 'Carry-on only ($0)'}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base font-bold text-[var(--fc-text)]">
                  Total you pay
                </span>
                <span className="font-mono text-3xl font-bold text-[var(--fc-text)] tabular-nums">
                  {formatBookingMoney(finalTotalPaid, selectedOffer.currency)}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-xs text-[var(--fc-muted)] leading-relaxed flex items-start gap-2">
                <ShieldCheck
                  className="w-4 h-4 text-[var(--fc-success)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  Test booking mode: no card is charged. Confirming saves this trip to your
                  tracker with instant delay alerts. Or click “Book this” to finish on the
                  airline website.
                </span>
              </div>

              <div className="space-y-2.5">
                <button
                  type="submit"
                  disabled={isConfirming}
                  className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 disabled:opacity-60 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  {isConfirming ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                      <span>Confirming your test booking...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                      <span>Confirm booking &amp; track trip</span>
                    </>
                  )}
                </button>

                <a
                  href={selectedOffer.externalBookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-sm font-bold text-[var(--fc-text)] inline-flex items-center justify-center gap-1.5"
                >
                  <span>Book this on airline site</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* SCREEN 4: DONE (RETRO TICKET + TRIP TRACKER) */}
      {step === 4 && confirmation && bookedBout && (
        <section className="space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--fc-success)]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Booking saved &amp; disruption alerts turned on</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
              You are all set for {bookedBout.destination.city}
            </h2>
          </div>

          {/* Retro Boarding Ticket Confirmation */}
          <TravelerPass variant="confirmation" confirmation={confirmation} />

          {/* Live Trip Tracker & Alerts */}
          <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-3xl p-5 sm:p-6 space-y-5 shadow-sm">
            <TripTracker bout={bookedBout} />

            <div className="p-4 rounded-2xl bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] text-base text-[var(--fc-text)] flex items-start gap-3">
              <Clock
                className="w-5 h-5 text-[var(--fc-primary)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p>
                Disruption alerts are active for {bookedBout.flightNumber}. If the flight is
                ever delayed or canceled, open this trip for instant rebooking options and
                money-back help.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenTrip(bookedBout.id)}
                  className="min-h-[52px] px-6 py-3 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center gap-2 shadow-sm"
                >
                  <span>Open Trip Tracker &amp; Alerts</span>
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </button>

                <a
                  href={confirmation.bookingSummary.externalBookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[52px] px-5 py-3 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-base font-bold text-[var(--fc-text)] inline-flex items-center gap-2"
                >
                  <span>Book this on airline site</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>

              <button
                type="button"
                onClick={onGoToTrips}
                className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] underline"
              >
                See all my trips
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
