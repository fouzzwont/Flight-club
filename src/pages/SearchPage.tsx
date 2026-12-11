import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Compass,
  Plane,
  Plus,
  Search as SearchIcon,
} from 'lucide-react';
import { DataSourceBadge } from '../components/DataSourceBadge';
import { GeraldMascot } from '../components/GeraldMascot';
import { FlightListSkeleton } from '../components/SkeletonCards';
import { StatusIndicator } from '../components/StatusIndicator';
import { TripTracker } from '../components/TripTracker';
import { findAirportByIata } from '../data/airports';
import { formatPlainDate, formatPlainTime } from '../lib/dateFormat';
import { toUserErrorMessage } from '../lib/errors';
import {
  NormalizedFlightStatus,
  normalizeFlightNumber,
} from '../lib/flightNormalization';
import { triggerHaptic } from '../lib/haptics';
import { useI18n } from '../lib/i18n';
import { fetchLiveFlightStatus } from '../services/flightDataProvider';
import {
  Airport,
  Bout,
  CabinClass,
  DisruptionReason,
  FlightDataMeta,
  FlightStatus,
} from '../types/flightClub';

interface SearchPageProps {
  bouts: Bout[];
  defaultHomeAirportIata?: string;
  onBack: () => void;
  onOpenBout: (boutId: string) => void;
  onSaveFoundFlight: (data: {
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
    status?: FlightStatus;
    delayMinutes?: number;
    arrivalDelayMinutes?: number;
    departureDelayMinutes?: number;
    reason?: DisruptionReason;
    newDeparture?: string;
    newArrival?: string;
    terminal?: string;
    gate?: string;
    flightDataMeta?: FlightDataMeta | null;
  }) => Bout;
  onOpenBooking?: () => void;
  onOpenNavigation?: () => void;
}

export const SearchPage: React.FC<SearchPageProps> = ({
  bouts,
  defaultHomeAirportIata = 'LHR',
  onBack,
  onOpenBout,
  onSaveFoundFlight,
  onOpenBooking,
  onOpenNavigation,
}) => {
  const { t } = useI18n();
  const [flightQuery, setFlightQuery] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [liveResult, setLiveResult] = useState<NormalizedFlightStatus | null>(
    null
  );
  const [savedFilter, setSavedFilter] = useState('');

  const filteredSavedBouts = useMemo(() => {
    const q = savedFilter.trim().toLowerCase();
    if (!q) return bouts;
    return bouts.filter(
      (b) =>
        b.flightNumber.toLowerCase().includes(q) ||
        b.airline.toLowerCase().includes(q) ||
        b.origin.city.toLowerCase().includes(q) ||
        b.origin.iata.toLowerCase().includes(q) ||
        b.destination.city.toLowerCase().includes(q) ||
        b.destination.iata.toLowerCase().includes(q)
    );
  }, [bouts, savedFilter]);

  const handleCheckFlight = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = normalizeFlightNumber(flightQuery);
    if (!parsed.valid) {
      setSearchError(
        'Please enter a flight number like BA177 or AA100 (airline letters plus numbers).'
      );
      return;
    }

    triggerHaptic('light');
    setIsSearching(true);
    setSearchError(null);
    setLiveResult(null);

    try {
      const res = await fetchLiveFlightStatus({
        flightNumber: parsed.canonical,
        date,
      });
      setLiveResult(res.status);
    } catch (err) {
      setSearchError(toUserErrorMessage(err));
    } finally {
      setIsSearching(false);
    }
  };

  const previewBout: Bout | null = useMemo(() => {
    if (!liveResult) return null;
    const orig =
      findAirportByIata(liveResult.originIata || defaultHomeAirportIata) ||
      findAirportByIata('LHR')!;
    const dest =
      findAirportByIata(liveResult.destinationIata || 'JFK') ||
      findAirportByIata('JFK')!;
    return {
      id: 'preview-search',
      airline: liveResult.airline || 'Airline',
      airlineCode: liveResult.airlineCode || 'XX',
      flightNumber: liveResult.flightNumber,
      date,
      scheduledDeparture: liveResult.scheduledDeparture || '09:00',
      scheduledArrival: liveResult.scheduledArrival || '12:00',
      origin: orig,
      destination: dest,
      bookingReference: '',
      cabinClass: 'Economy',
      passengers: 1,
      passengerName: '',
      passengerEmail: '',
      status: liveResult.uiStatus,
      delayMinutes: liveResult.delayMinutes,
      arrivalDelayMinutes: liveResult.arrivalDelayMinutes ?? undefined,
      departureDelayMinutes: liveResult.departureDelayMinutes ?? undefined,
      reason: liveResult.reason,
      newDeparture: liveResult.newDeparture || liveResult.scheduledDeparture,
      newArrival: liveResult.newArrival || liveResult.scheduledArrival,
      terminal: liveResult.terminal || '',
      gate: liveResult.gate || '',
      flightDataMeta: liveResult.meta,
      checklistState: {},
      gamePlan: null,
      claim: {
        status: 'Draft',
        letterSubject: '',
        letterBody: '',
        submittedDate: '',
        followUpDeadline: date,
        notes: '',
        history: [],
      },
      receipts: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [liveResult, date, defaultHomeAirportIata]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
      <div className="space-y-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.nav.backToTrips}</span>
        </button>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
          {t.search.title}
        </h1>
        <p className="text-base text-[var(--fc-muted)]">{t.search.subtitle}</p>
      </div>

      {(onOpenBooking || onOpenNavigation) && (
        <section className="bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[var(--fc-text)]">
              Check terminals &amp; transit, or book a flight
            </h2>
            <p className="text-sm sm:text-base text-[var(--fc-muted)]">
              Inspect door-to-door airport metro, transfers, and terminals first, or book with full prices up front.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenNavigation && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenNavigation();
                }}
                className="min-h-[52px] px-4 py-2.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm sm:text-base font-bold text-[var(--fc-text)] inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Compass className="w-5 h-5 text-[var(--fc-primary)]" aria-hidden="true" />
                <span>Flight guide</span>
              </button>
            )}
            {onOpenBooking && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenBooking();
                }}
                className="min-h-[52px] px-5 py-2.5 rounded-xl bg-[var(--fc-accent)] hover:opacity-90 text-[var(--fc-accent-fg)] text-base font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Plane className="w-5 h-5" aria-hidden="true" />
                <span>Book a flight</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Live Flight Number Search */}
      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Plane className="w-5 h-5 text-[var(--fc-primary)]" aria-hidden="true" />
          <h2 className="text-xl font-bold text-[var(--fc-text)]">
            {t.search.flightLookupTitle}
          </h2>
        </div>

        <form
          onSubmit={handleCheckFlight}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-6">
            <label
              htmlFor="search-flight-number"
              className="block text-sm font-semibold text-[var(--fc-muted)] mb-1.5"
            >
              Flight number
            </label>
            <input
              id="search-flight-number"
              type="text"
              value={flightQuery}
              onChange={(e) => setFlightQuery(e.target.value.toUpperCase())}
              placeholder={t.search.flightPlaceholder}
              className="w-full min-h-[52px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] text-base font-mono text-[var(--fc-text)]"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="search-flight-date"
              className="block text-sm font-semibold text-[var(--fc-muted)] mb-1.5"
            >
              Flight date
            </label>
            <div className="relative">
              <Calendar
                className="w-4 h-4 text-[var(--fc-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="search-flight-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[52px] pl-10 pr-3 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] text-base text-[var(--fc-text)]"
              />
            </div>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={isSearching}
              className="w-full min-h-[52px] px-5 py-2.5 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 disabled:opacity-60 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center justify-center gap-2"
            >
              <SearchIcon className="w-5 h-5" aria-hidden="true" />
              <span>{t.search.checkStatusButton}</span>
            </button>
          </div>
        </form>

        {isSearching && (
          <FlightListSkeleton count={1} label="Checking live flight status" />
        )}

        {searchError && !isSearching && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-base text-[var(--fc-danger)] font-medium"
          >
            {searchError}
          </div>
        )}

        {previewBout && liveResult && !isSearching && (
          <div className="p-5 rounded-2xl border border-[var(--fc-tint-border)] bg-[var(--fc-tint-bg)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--fc-muted)]">
                  <span className="font-mono font-bold text-[var(--fc-primary)]">
                    {previewBout.flightNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{previewBout.airline}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatPlainDate(previewBout.date)}</span>
                </div>
                <h3 className="text-xl font-bold text-[var(--fc-text)]">
                  {previewBout.origin.city} ({previewBout.origin.iata}) →{' '}
                  {previewBout.destination.city} ({previewBout.destination.iata})
                </h3>
                <p className="text-sm text-[var(--fc-muted)]">
                  Scheduled {formatPlainTime(previewBout.scheduledDeparture)} to{' '}
                  {formatPlainTime(previewBout.scheduledArrival)}
                  {previewBout.terminal
                    ? ` · Terminal ${previewBout.terminal}`
                    : ''}
                  {previewBout.gate && previewBout.gate !== 'To be announced'
                    ? ` · Gate ${previewBout.gate}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-col items-start sm:items-end gap-1.5">
                <DataSourceBadge meta={previewBout.flightDataMeta} />
                <StatusIndicator
                  status={previewBout.status}
                  delayMinutes={previewBout.delayMinutes}
                />
              </div>
            </div>

            <TripTracker bout={previewBout} />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('success');
                  const saved = onSaveFoundFlight({
                    airline: previewBout.airline,
                    airlineCode: previewBout.airlineCode,
                    flightNumber: previewBout.flightNumber,
                    date: previewBout.date,
                    scheduledDeparture: previewBout.scheduledDeparture,
                    scheduledArrival: previewBout.scheduledArrival,
                    origin: previewBout.origin,
                    destination: previewBout.destination,
                    bookingReference: '',
                    cabinClass: 'Economy',
                    passengers: 1,
                    passengerName: '',
                    passengerEmail: '',
                    status: previewBout.status,
                    delayMinutes: previewBout.delayMinutes,
                    arrivalDelayMinutes: previewBout.arrivalDelayMinutes,
                    departureDelayMinutes: previewBout.departureDelayMinutes,
                    reason: previewBout.reason,
                    newDeparture: previewBout.newDeparture,
                    newArrival: previewBout.newArrival,
                    terminal: previewBout.terminal,
                    gate: previewBout.gate,
                    flightDataMeta: previewBout.flightDataMeta,
                  });
                  onOpenBout(saved.id);
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold inline-flex items-center gap-2"
              >
                <Plus className="w-5 h-5" aria-hidden="true" />
                <span>{t.search.addThisFlight}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Filter Saved Trips */}
      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[var(--fc-text)]">
            {t.search.savedTripsTitle}
          </h2>
          <div className="relative w-full sm:w-80">
            <SearchIcon
              className="w-4 h-4 text-[var(--fc-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="search-saved-filter" className="sr-only">
              {t.search.filterPlaceholder}
            </label>
            <input
              id="search-saved-filter"
              type="search"
              value={savedFilter}
              onChange={(e) => setSavedFilter(e.target.value)}
              placeholder={t.search.filterPlaceholder}
              className="w-full min-h-[48px] pl-10 pr-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] text-base text-[var(--fc-text)]"
            />
          </div>
        </div>

        {filteredSavedBouts.length === 0 ? (
          <div className="py-6 flex items-center gap-4">
            <GeraldMascot size="sm" mood="gentle" />
            <p className="text-base text-[var(--fc-muted)]">
              {t.search.noSavedMatches}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--fc-border)]">
            {filteredSavedBouts.map((b) => (
              <div
                key={b.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--fc-muted)]">
                    <span className="font-mono font-bold text-[var(--fc-primary)]">
                      {b.flightNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{b.airline}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatPlainDate(b.date)}</span>
                  </div>
                  <div className="text-lg font-bold text-[var(--fc-text)]">
                    {b.origin.city} ({b.origin.iata}) → {b.destination.city} (
                    {b.destination.iata})
                  </div>
                  <StatusIndicator
                    status={b.status}
                    delayMinutes={b.delayMinutes}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onOpenBout(b.id)}
                  className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-sm font-bold inline-flex items-center gap-1.5 self-start sm:self-center shrink-0"
                >
                  <span>{t.search.openTrip}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
