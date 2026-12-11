import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  Compass,
  Plane,
  Search as SearchIcon,
} from 'lucide-react';
import { AirportSelect } from '../components/AirportSelect';
import { FlightNavigationBoard } from '../components/FlightNavigationBoard';
import { FlightListSkeleton } from '../components/SkeletonCards';
import { findAirportByIata } from '../data/airports';
import { formatBookingMoney } from '../lib/bookingRanking';
import { formatPlainDate, formatPlainTime } from '../lib/dateFormat';
import { toUserErrorMessage } from '../lib/errors';
import {
  buildNavigationPlanFromOffer,
  buildNavigationPlanFromStatus,
  getTypicalTerminalForCarrier,
  PreviewStageOverride,
} from '../lib/flightNavigation';
import { normalizeFlightNumber, NormalizedFlightStatus } from '../lib/flightNormalization';
import { triggerHaptic } from '../lib/haptics';
import { formatMinutesAsDuration } from '../lib/rulesEngine';
import { searchBookingFlightsApi } from '../services/bookingService';
import { fetchLiveFlightStatus } from '../services/flightDataProvider';
import { BookingFlightOffer } from '../types/booking';
import { Airport } from '../types/flightClub';

interface FlightNavigationPageProps {
  defaultHomeAirportIata?: string;
  onBack: () => void;
  onBookRoute: (params: {
    from: string;
    to: string;
    date: string;
  }) => void;
}

type NavMode = 'route' | 'flight_number';

export const FlightNavigationPage: React.FC<FlightNavigationPageProps> = ({
  defaultHomeAirportIata = 'DEL',
  onBack,
  onBookRoute,
}) => {
  const [mode, setMode] = useState<NavMode>('route');

  // Route finder state
  const defaultOrigin = useMemo(
    () =>
      findAirportByIata(defaultHomeAirportIata) || findAirportByIata('DEL')!,
    [defaultHomeAirportIata]
  );
  const defaultDest = useMemo(() => {
    if (defaultOrigin.iata === 'BOM') return findAirportByIata('DEL')!;
    if (defaultOrigin.iata === 'LHR') return findAirportByIata('JFK')!;
    return findAirportByIata('BOM')!;
  }, [defaultOrigin.iata]);

  const [origin, setOrigin] = useState<Airport>(defaultOrigin);
  const [destination, setDestination] = useState<Airport>(defaultDest);
  const [routeDate, setRouteDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [offers, setOffers] = useState<BookingFlightOffer[]>([]);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);

  // Flight number live tracker state
  const [flightQuery, setFlightQuery] = useState('BA177');
  const [flightDate, setFlightDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [loadingFlight, setLoadingFlight] = useState(false);
  const [flightError, setFlightError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<NormalizedFlightStatus | null>(
    null
  );

  // Stage preview toggle
  const [previewStage, setPreviewStage] = useState<PreviewStageOverride>('auto');

  const runRouteNavigationSearch = async (
    fromAirport: Airport,
    toAirport: Airport,
    targetDate: string
  ) => {
    if (fromAirport.iata === toAirport.iata) {
      setRouteError('Please pick two different airports to compare route connectivity.');
      return;
    }
    setRouteError(null);
    setLoadingOffers(true);
    setPreviewStage('auto');
    try {
      const res = await searchBookingFlightsApi({
        originIata: fromAirport.iata,
        destinationIata: toAirport.iata,
        date: targetDate,
        travelers: 1,
      });
      setOffers(res.offers);
      setSelectedOfferId(res.offers[0]?.id || null);
    } catch (err) {
      setRouteError(toUserErrorMessage(err));
    } finally {
      setLoadingOffers(false);
    }
  };

  const runFlightNumberLookup = async (rawNum: string, targetDate: string) => {
    const parsed = normalizeFlightNumber(rawNum);
    if (!parsed.valid) {
      setFlightError(
        'Please enter a flight number like BA177, AI115, or 6E 204.'
      );
      return;
    }
    setFlightError(null);
    setLoadingFlight(true);
    setPreviewStage('auto');
    try {
      const res = await fetchLiveFlightStatus({
        flightNumber: parsed.canonical,
        date: targetDate,
      });
      setLiveStatus(res.status);
    } catch (err) {
      setFlightError(toUserErrorMessage(err));
    } finally {
      setLoadingFlight(false);
    }
  };

  const selectedOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) || offers[0] || null,
    [offers, selectedOfferId]
  );

  const offerNavigationPlan = useMemo(
    () =>
      selectedOffer
        ? buildNavigationPlanFromOffer(selectedOffer, previewStage)
        : null,
    [selectedOffer, previewStage]
  );

  const liveNavigationPlan = useMemo(
    () =>
      liveStatus
        ? buildNavigationPlanFromStatus(liveStatus, flightDate, previewStage)
        : null,
    [liveStatus, flightDate, previewStage]
  );

  const handleQuickPreset = (fromCode: string, toCode: string) => {
    const f = findAirportByIata(fromCode);
    const t = findAirportByIata(toCode);
    if (!f || !t) return;
    triggerHaptic('light');
    setMode('route');
    setOrigin(f);
    setDestination(t);
    void runRouteNavigationSearch(f, t, routeDate);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--fc-primary)]">
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Step-by-step flight &amp; airport guide</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
            Flight navigation &amp; connectivity
          </h1>
          <p className="text-base text-[var(--fc-muted)] max-w-2xl">
            Check terminals, gates, airport metro or buses, layover transfers, and live timing before you book or head to the airport.
          </p>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Choose how to inspect a flight route"
          className="inline-flex items-center gap-1.5 p-1.5 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'route'}
            onClick={() => {
              triggerHaptic('light');
              setMode('route');
            }}
            className={`min-h-[48px] px-4 py-2 rounded-lg text-sm sm:text-base font-bold transition-colors ${
              mode === 'route'
                ? 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)]'
                : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
            }`}
          >
            Check a route before booking
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'flight_number'}
            onClick={() => {
              triggerHaptic('light');
              setMode('flight_number');
            }}
            className={`min-h-[48px] px-4 py-2 rounded-lg text-sm sm:text-base font-bold transition-colors ${
              mode === 'flight_number'
                ? 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)]'
                : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
            }`}
          >
            Track by flight number
          </button>
        </div>
      </div>

      {/* MODE 1: PRE-BOOKING ROUTE & CONNECTIVITY CHECKER */}
      {mode === 'route' && (
        <div className="space-y-6">
          <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                triggerHaptic('medium');
                void runRouteNavigationSearch(origin, destination, routeDate);
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
                <div className="md:col-span-5">
                  <AirportSelect
                    id="nav-origin"
                    label="Flying from"
                    value={origin}
                    onChange={setOrigin}
                  />
                </div>
                <div className="md:col-span-1 flex justify-center">
                  <button
                    type="button"
                    aria-label="Swap airports"
                    onClick={() => {
                      triggerHaptic('light');
                      const prev = origin;
                      setOrigin(destination);
                      setDestination(prev);
                    }}
                    className="min-h-[48px] min-w-[48px] rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] flex items-center justify-center text-[var(--fc-text)]"
                  >
                    <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="md:col-span-5">
                  <AirportSelect
                    id="nav-destination"
                    label="Flying to"
                    value={destination}
                    onChange={setDestination}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="sm:w-64">
                  <label
                    htmlFor="nav-route-date"
                    className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                  >
                    Travel date
                  </label>
                  <div className="relative">
                    <Calendar
                      className="w-4 h-4 text-[var(--fc-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="nav-route-date"
                      type="date"
                      value={routeDate}
                      onChange={(e) => setRouteDate(e.target.value)}
                      className="w-full min-h-[52px] pl-10 pr-3 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={loadingOffers}
                    className="min-h-[52px] px-6 py-2.5 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center gap-2"
                  >
                    <SearchIcon className="w-5 h-5" aria-hidden="true" />
                    <span>Show flights, terminals &amp; transit</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Quick sample presets */}
            <div className="pt-2 border-t border-[var(--fc-border)] flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-[var(--fc-muted)]">
                Quick examples:
              </span>
              <button
                type="button"
                onClick={() => handleQuickPreset('DEL', 'BOM')}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:border-[var(--fc-primary)] font-semibold text-[var(--fc-text)]"
              >
                New Delhi → Mumbai
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('LHR', 'JFK')}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:border-[var(--fc-primary)] font-semibold text-[var(--fc-text)]"
              >
                London → New York
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('BLR', 'CDG')}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:border-[var(--fc-primary)] font-semibold text-[var(--fc-text)]"
              >
                Bengaluru → Paris
              </button>
            </div>
          </section>

          {loadingOffers && (
            <FlightListSkeleton
              count={3}
              label="Loading terminals, connections, and transit options"
            />
          )}

          {routeError && !loadingOffers && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-base font-medium text-[var(--fc-danger)]"
            >
              {routeError}
            </div>
          )}

          {/* Side-by-side Offer Strip so user picks WHICH flight's route timeline to inspect */}
          {!loadingOffers && offers.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-[var(--fc-text)]">
                  Pick a flight to view its step-by-step terminal &amp; transit map
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onBookRoute({
                      from: origin.iata,
                      to: destination.iata,
                      date: routeDate,
                    })
                  }
                  className="min-h-[48px] px-5 py-2 rounded-xl bg-[var(--fc-accent)] hover:opacity-90 text-[var(--fc-accent-fg)] text-sm font-bold inline-flex items-center gap-2"
                >
                  <Plane className="w-4 h-4" aria-hidden="true" />
                  <span>Book a flight on this route</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {offers.map((offer) => {
                  const isActive = offer.id === selectedOffer?.id;
                  const depTerm = getTypicalTerminalForCarrier(
                    offer.origin.iata,
                    offer.airlineCode,
                    offer.origin.country !== offer.destination.country
                  );
                  return (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setSelectedOfferId(offer.id);
                      }}
                      className={`min-h-[120px] p-4 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-colors ${
                        isActive
                          ? 'bg-[var(--fc-tint-bg)] border-2 border-[var(--fc-primary)] shadow-sm'
                          : 'bg-[var(--fc-surface)] border-[var(--fc-border)] hover:border-[var(--fc-primary)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="font-mono text-[var(--fc-primary)]">
                          {offer.flightNumber} · {offer.airline}
                        </span>
                        <span className="font-mono text-base text-[var(--fc-text)]">
                          {formatBookingMoney(offer.totalPerPerson, offer.currency)}
                        </span>
                      </div>

                      <div className="text-base font-bold text-[var(--fc-text)]">
                        {formatPlainTime(offer.departureTime)} →{' '}
                        {formatPlainTime(offer.arrivalTime)}
                      </div>

                      <div className="text-xs text-[var(--fc-muted)] space-y-0.5">
                        <div>
                          Terminal {depTerm} ·{' '}
                          {formatMinutesAsDuration(offer.durationMinutes)}
                        </div>
                        <div className="font-semibold text-[var(--fc-text)]">
                          {offer.stops === 0
                            ? 'Direct — easy terminal walk'
                            : `1 stop (${offer.connectionMinutes}m in ${offer.stopAirports[0]})`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {offerNavigationPlan && (
                <FlightNavigationBoard
                  plan={offerNavigationPlan}
                  previewStage={previewStage}
                  onChangePreviewStage={setPreviewStage}
                  onCheckLiveStatus={() => {
                    if (!selectedOffer) return;
                    setMode('flight_number');
                    setFlightQuery(selectedOffer.flightNumber);
                    const today = new Date().toISOString().slice(0, 10);
                    setFlightDate(today);
                    void runFlightNumberLookup(selectedOffer.flightNumber, today);
                  }}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* MODE 2: TRACK BY FLIGHT NUMBER (LIKE WHERE'S MY TRAIN) */}
      {mode === 'flight_number' && (
        <div className="space-y-6">
          <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                triggerHaptic('medium');
                void runFlightNumberLookup(flightQuery, flightDate);
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-5">
                <label
                  htmlFor="nav-flight-number"
                  className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                >
                  Flight number
                </label>
                <input
                  id="nav-flight-number"
                  type="text"
                  value={flightQuery}
                  onChange={(e) => setFlightQuery(e.target.value.toUpperCase())}
                  placeholder="For example, BA177 or 6E 204"
                  className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base font-mono text-[var(--fc-text)]"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="nav-flight-date"
                  className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
                >
                  Flight date
                </label>
                <input
                  id="nav-flight-date"
                  type="date"
                  value={flightDate}
                  onChange={(e) => setFlightDate(e.target.value)}
                  className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-base text-[var(--fc-text)]"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={loadingFlight}
                  className="w-full min-h-[52px] px-5 py-2.5 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center justify-center gap-2"
                >
                  <SearchIcon className="w-5 h-5" aria-hidden="true" />
                  <span>Where is it?</span>
                </button>
              </div>
            </form>

            <div className="pt-2 border-t border-[var(--fc-border)] flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-[var(--fc-muted)]">
                Try live check:
              </span>
              {['BA177', 'AI115', '6E204', 'AA100'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setFlightQuery(code);
                    void runFlightNumberLookup(code, flightDate);
                  }}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:border-[var(--fc-primary)] font-mono font-bold text-[var(--fc-text)]"
                >
                  {code}
                </button>
              ))}
            </div>
          </section>

          {loadingFlight && (
            <FlightListSkeleton
              count={2}
              label={`Checking live position and terminal for ${flightQuery}`}
            />
          )}

          {flightError && !loadingFlight && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-base font-medium text-[var(--fc-danger)]"
            >
              {flightError}
            </div>
          )}

          {!loadingFlight && liveNavigationPlan && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[var(--fc-muted)]">
                  Showing {liveNavigationPlan.flightNumber} on{' '}
                  {formatPlainDate(flightDate)}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onBookRoute({
                      from: liveNavigationPlan.origin.iata,
                      to: liveNavigationPlan.destination.iata,
                      date: flightDate,
                    })
                  }
                  className="min-h-[48px] px-5 py-2 rounded-xl bg-[var(--fc-accent)] hover:opacity-90 text-[var(--fc-accent-fg)] text-sm font-bold inline-flex items-center gap-2"
                >
                  <Plane className="w-4 h-4" aria-hidden="true" />
                  <span>Book this route</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <FlightNavigationBoard
                plan={liveNavigationPlan}
                previewStage={previewStage}
                onChangePreviewStage={setPreviewStage}
                onCheckLiveStatus={() =>
                  void runFlightNumberLookup(flightQuery, flightDate)
                }
                isCheckingLive={loadingFlight}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
