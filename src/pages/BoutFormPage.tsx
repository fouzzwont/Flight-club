import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Search } from 'lucide-react';
import { AirportSelect } from '../components/AirportSelect';
import { DataSourceBadge } from '../components/DataSourceBadge';
import { AIRLINES, findAirportByIata } from '../data/airports';
import { COPY } from '../lib/copy';
import {
  NormalizedFlightStatus,
  normalizeFlightNumber,
} from '../lib/flightNormalization';
import { BoutInputSchema } from '../lib/schemas';
import { fetchLiveFlightStatus } from '../services/flightDataProvider';
import {
  Airport,
  Bout,
  CabinClass,
  ConnectingFlightInfo,
  DisruptionReason,
  FlightDataMeta,
  FlightStatus,
} from '../types/flightClub';

interface BoutFormPageProps {
  initialBout?: Bout | null;
  defaultHomeAirportIata?: string;
  onCancel: () => void;
  onSave: (data: {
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
    missedConnection?: boolean;
    connectingFlight?: ConnectingFlightInfo | null;
    terminal?: string;
    gate?: string;
    flightDataMeta?: FlightDataMeta | null;
  }) => void;
}

async function resolveAirportCode(
  iata: string,
  fallbackName?: string
): Promise<Airport | null> {
  const clean = iata.trim().toUpperCase();
  if (!clean) return null;
  const local = findAirportByIata(clean);
  if (local) return local;
  try {
    const res = await fetch('/api/airport-info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: clean }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.airport?.iata) {
        return data.airport as Airport;
      }
    }
  } catch {
    // ignore network failure and fall back below
  }
  return {
    iata: clean,
    name: fallbackName || `${clean} Airport`,
    city: clean,
    country: '',
    region: 'OTHER',
    lat: 0,
    lon: 0,
  };
}

export const BoutFormPage: React.FC<BoutFormPageProps> = ({
  initialBout,
  defaultHomeAirportIata = 'LHR',
  onCancel,
  onSave,
}) => {
  const homeAirport =
    findAirportByIata(defaultHomeAirportIata) || findAirportByIata('LHR')!;
  const fallbackDest =
    homeAirport.iata === 'JFK'
      ? findAirportByIata('LHR')!
      : findAirportByIata('JFK')!;

  const [airlineCode, setAirlineCode] = useState(
    initialBout?.airlineCode || 'BA'
  );
  const [customAirline, setCustomAirline] = useState(
    initialBout?.airline || 'British Airways'
  );
  const [flightNumber, setFlightNumber] = useState(
    initialBout?.flightNumber || 'BA177'
  );
  const [date, setDate] = useState(
    initialBout?.date || new Date().toISOString().slice(0, 10)
  );
  const [scheduledDeparture, setScheduledDeparture] = useState(
    initialBout?.scheduledDeparture || '13:05'
  );
  const [scheduledArrival, setScheduledArrival] = useState(
    initialBout?.scheduledArrival || '16:10'
  );
  const [origin, setOrigin] = useState<Airport>(
    initialBout?.origin || homeAirport
  );
  const [destination, setDestination] = useState<Airport>(
    initialBout?.destination || fallbackDest
  );
  const [bookingReference, setBookingReference] = useState(
    initialBout?.bookingReference || ''
  );
  const [cabinClass, setCabinClass] = useState<CabinClass>(
    initialBout?.cabinClass || 'Economy'
  );
  const [passengers, setPassengers] = useState(initialBout?.passengers || 1);
  const [passengerName, setPassengerName] = useState(
    initialBout?.passengerName || ''
  );
  const [passengerEmail, setPassengerEmail] = useState(
    initialBout?.passengerEmail || ''
  );

  // Optional connecting flight
  const [hasConnection, setHasConnection] = useState(
    Boolean(initialBout?.connectingFlight)
  );
  const [connFlightNumber, setConnFlightNumber] = useState(
    initialBout?.connectingFlight?.flightNumber || ''
  );
  const [connDestIata, setConnDestIata] = useState(
    initialBout?.connectingFlight?.destinationIata || ''
  );
  const [connScheduledDeparture, setConnScheduledDeparture] = useState(
    initialBout?.connectingFlight?.scheduledDeparture || ''
  );

  // Lookup state
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookedUpStatus, setLookedUpStatus] =
    useState<NormalizedFlightStatus | null>(null);

  const [error, setError] = useState('');

  const handleAirlineSelect = (code: string) => {
    setAirlineCode(code);
    const match = AIRLINES.find((a) => a.code === code);
    if (match) {
      setCustomAirline(match.name);
      if (
        !initialBout &&
        (!flightNumber || /^[A-Z0-9]{2}\d+$/.test(flightNumber))
      ) {
        setFlightNumber(`${code}204`);
      }
    }
  };

  const handleLookupFlight = async () => {
    const parsedNum = normalizeFlightNumber(flightNumber);
    if (!parsedNum.valid) {
      setLookupError(
        parsedNum.error ||
          'Please enter a flight number with letters and numbers first (for example, BA177 or 6E 204).'
      );
      setLookupMessage(null);
      return;
    }

    setLookingUp(true);
    setLookupError(null);
    setLookupMessage(null);

    try {
      const connParsed = normalizeFlightNumber(connFlightNumber);
      const connectingFlight: ConnectingFlightInfo | null =
        hasConnection && connScheduledDeparture
          ? {
              flightNumber: connParsed.canonical || 'NEXT',
              destinationIata: connDestIata.trim().toUpperCase() || destination.iata,
              scheduledDeparture: connScheduledDeparture,
            }
          : null;

      const { status } = await fetchLiveFlightStatus({
        flightNumber: parsedNum.canonical,
        date,
        connectingFlight,
        isSample: Boolean(initialBout?.isSample),
      });

      setFlightNumber(status.flightNumber);
      if (status.airlineCode) setAirlineCode(status.airlineCode);
      if (status.airline) setCustomAirline(status.airline);
      if (status.scheduledDeparture) {
        setScheduledDeparture(status.scheduledDeparture);
      }
      if (status.scheduledArrival) {
        setScheduledArrival(status.scheduledArrival);
      }

      const [resolvedOrig, resolvedDest] = await Promise.all([
        status.originIata
          ? resolveAirportCode(status.originIata, status.originName)
          : Promise.resolve(null),
        status.destinationIata
          ? resolveAirportCode(status.destinationIata, status.destinationName)
          : Promise.resolve(null),
      ]);
      if (resolvedOrig) setOrigin(resolvedOrig);
      if (resolvedDest) setDestination(resolvedDest);

      setLookedUpStatus(status);
      setLookupMessage(
        `Found ${status.airline} ${status.flightNumber} (${status.originIata} to ${status.destinationIata}). Please check that the airports and times look right.`
      );
    } catch (err) {
      setLookedUpStatus(null);
      setLookupError(
        err instanceof Error
          ? err.message
          : 'We could not find live details for that flight number and date.'
      );
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const parsedNum = normalizeFlightNumber(flightNumber);
    const cleanFlightNo = parsedNum.canonical || flightNumber.trim().toUpperCase();
    const parsed = BoutInputSchema.safeParse({
      airline: customAirline.trim() || 'Airline',
      airlineCode: airlineCode.trim().toUpperCase(),
      flightNumber: cleanFlightNo,
      date,
      scheduledDeparture,
      scheduledArrival,
      origin,
      destination,
      bookingReference: bookingReference.trim().toUpperCase(),
      cabinClass,
      passengers: Math.max(1, Number(passengers) || 1),
      passengerName: passengerName.trim(),
      passengerEmail: passengerEmail.trim(),
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ||
          'Please check the flight details above.'
      );
      return;
    }

    const connParsed = normalizeFlightNumber(connFlightNumber);
    const connectingFlight: ConnectingFlightInfo | null =
      hasConnection && connScheduledDeparture
        ? {
            flightNumber: connParsed.canonical || 'NEXT',
            destinationIata: connDestIata.trim().toUpperCase() || parsed.data.destination.iata,
            scheduledDeparture: connScheduledDeparture,
          }
        : null;

    setError('');
    onSave({
      ...parsed.data,
      connectingFlight,
      ...(lookedUpStatus
        ? {
            status: lookedUpStatus.uiStatus,
            delayMinutes: lookedUpStatus.delayMinutes,
            arrivalDelayMinutes: lookedUpStatus.arrivalDelayMinutes ?? undefined,
            departureDelayMinutes: lookedUpStatus.departureDelayMinutes ?? undefined,
            reason: lookedUpStatus.reason,
            newDeparture: lookedUpStatus.newDeparture,
            newArrival: lookedUpStatus.newArrival,
            missedConnection: lookedUpStatus.missedConnection,
            terminal: lookedUpStatus.terminal,
            gate: lookedUpStatus.gate,
            flightDataMeta: lookedUpStatus.meta,
          }
        : {}),
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="space-y-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{COPY.nav.backToTrips}</span>
        </button>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
          {initialBout ? `Edit ${initialBout.flightNumber}` : COPY.nav.newTrip}
        </h1>
        <p className="text-base text-[var(--fc-muted)]">
          Enter your flight number and date to look up live details, or fill in your ticket details below.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm"
      >
        {error && (
          <div className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-sm text-[var(--fc-danger)] font-semibold">
            {error}
          </div>
        )}

        {/* Quick Live Flight Lookup */}
        <div className="p-4 rounded-2xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label
                htmlFor="flight-number"
                className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
              >
                Flight number
              </label>
              <input
                id="flight-number"
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
                placeholder="For example, BA177 or 6E 204"
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-base text-[var(--fc-text)] uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fc-primary)]"
              />
            </div>
            <div className="sm:w-44">
              <label
                htmlFor="flight-date"
                className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
              >
                Flight date
              </label>
              <input
                id="flight-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-base text-[var(--fc-text)]"
              />
            </div>
            <button
              type="button"
              disabled={lookingUp}
              onClick={() => void handleLookupFlight()}
              className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 disabled:opacity-60 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              {lookingUp ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Looking up...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>Look up flight details</span>
                </>
              )}
            </button>
          </div>

          {lookupMessage && (
            <div className="p-3 rounded-xl bg-[var(--fc-success-bg)] border border-[var(--fc-success-border)] text-sm text-[var(--fc-success)] flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                {lookupMessage}
              </span>
              {lookedUpStatus && (
                <DataSourceBadge meta={lookedUpStatus.meta} compact />
              )}
            </div>
          )}

          {lookupError && (
            <div className="p-3 rounded-xl bg-[var(--fc-warning-bg)] border border-[var(--fc-warning-border)] text-sm text-[var(--fc-warning)] font-medium">
              {lookupError}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="airline-select"
              className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
            >
              Airline
            </label>
            <select
              id="airline-select"
              value={
                AIRLINES.some((a) => a.code === airlineCode)
                  ? airlineCode
                  : 'OTHER'
              }
              onChange={(e) => {
                if (e.target.value === 'OTHER') {
                  setAirlineCode('XX');
                  setCustomAirline('');
                } else {
                  handleAirlineSelect(e.target.value);
                }
              }}
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fc-primary)]"
            >
              {AIRLINES.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.name} ({a.code})
                </option>
              ))}
              <option value="OTHER">Other airline</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="booking-ref"
              className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
            >
              Booking code (optional)
            </label>
            <input
              id="booking-ref"
              type="text"
              value={bookingReference}
              onChange={(e) => setBookingReference(e.target.value)}
              placeholder="For example, K9P4MX"
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-base uppercase text-[var(--fc-text)]"
            />
          </div>
        </div>

        {!AIRLINES.some((a) => a.code === airlineCode) && (
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-[var(--fc-text)] mb-1.5">
                Airline name
              </label>
              <input
                type="text"
                value={customAirline}
                onChange={(e) => setCustomAirline(e.target.value)}
                placeholder="Airline name"
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--fc-text)] mb-1.5">
                2-letter code
              </label>
              <input
                type="text"
                maxLength={3}
                value={airlineCode}
                onChange={(e) => setAirlineCode(e.target.value)}
                placeholder="XX"
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-base text-[var(--fc-text)] uppercase"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AirportSelect
            id="origin-airport"
            label="Airport you are flying from"
            value={origin}
            onChange={setOrigin}
          />
          <AirportSelect
            id="destination-airport"
            label="Airport you are flying to"
            value={destination}
            onChange={setDestination}
          />
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="sched-dep"
                className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
              >
                Scheduled departure time
              </label>
              <input
                id="sched-dep"
                type="time"
                value={scheduledDeparture}
                onChange={(e) => setScheduledDeparture(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-base text-[var(--fc-text)]"
              />
            </div>
            <div>
              <label
                htmlFor="sched-arr"
                className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
              >
                Scheduled arrival time
              </label>
              <input
                id="sched-arr"
                type="time"
                value={scheduledArrival}
                onChange={(e) => setScheduledArrival(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-base text-[var(--fc-text)]"
              />
            </div>
          </div>
          <p className="text-xs text-[var(--fc-muted)]">
            Use the local clock time shown on your ticket.
          </p>
        </div>

        {/* Optional Connecting Flight Check */}
        <div className="p-4 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] space-y-3">
          <label className="flex items-center gap-3 cursor-pointer min-h-[40px]">
            <input
              type="checkbox"
              checked={hasConnection}
              onChange={(e) => setHasConnection(e.target.checked)}
              className="w-5 h-5 rounded accent-[var(--fc-primary)]"
            />
            <span className="text-sm font-semibold text-[var(--fc-text)]">
              I have a connecting flight after {destination.iata} (helps spot missed connections)
            </span>
          </label>

          {hasConnection && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label
                  htmlFor="conn-flight-no"
                  className="block text-xs font-semibold text-[var(--fc-muted)] mb-1"
                >
                  Next flight number
                </label>
                <input
                  id="conn-flight-no"
                  type="text"
                  value={connFlightNumber}
                  onChange={(e) => setConnFlightNumber(e.target.value)}
                  placeholder="For example, BA283"
                  className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-sm uppercase text-[var(--fc-text)]"
                />
              </div>
              <div>
                <label
                  htmlFor="conn-dest"
                  className="block text-xs font-semibold text-[var(--fc-muted)] mb-1"
                >
                  Final airport code
                </label>
                <input
                  id="conn-dest"
                  type="text"
                  maxLength={4}
                  value={connDestIata}
                  onChange={(e) => setConnDestIata(e.target.value)}
                  placeholder="For example, LAX"
                  className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-sm uppercase text-[var(--fc-text)]"
                />
              </div>
              <div>
                <label
                  htmlFor="conn-dep"
                  className="block text-xs font-semibold text-[var(--fc-muted)] mb-1"
                >
                  Next departure time
                </label>
                <input
                  id="conn-dep"
                  type="time"
                  value={connScheduledDeparture}
                  onChange={(e) => setConnScheduledDeparture(e.target.value)}
                  className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-sm text-[var(--fc-text)]"
                />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="cabin-class"
              className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
            >
              Ticket class
            </label>
            <select
              id="cabin-class"
              value={cabinClass}
              onChange={(e) => setCabinClass(e.target.value as CabinClass)}
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)]"
            >
              <option value="Economy">Economy</option>
              <option value="Premium Economy">Premium Economy</option>
              <option value="Business">Business</option>
              <option value="First">First</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="passengers"
              className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
            >
              Number of travelers
            </label>
            <input
              id="passengers"
              type="number"
              min={1}
              max={9}
              value={passengers}
              onChange={(e) => setPassengers(Number(e.target.value))}
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl font-mono text-base text-[var(--fc-text)]"
            />
          </div>
        </div>

        <div className="ticket-divider pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="pax-name"
              className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
            >
              Your full name (for the airline letter)
            </label>
            <input
              id="pax-name"
              type="text"
              value={passengerName}
              onChange={(e) => setPassengerName(e.target.value)}
              placeholder="For example, Margaret Taylor"
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)]"
            />
          </div>
          <div>
            <label
              htmlFor="pax-email"
              className="block text-sm font-medium text-[var(--fc-text)] mb-1.5"
            >
              Your email address
            </label>
            <input
              id="pax-email"
              type="email"
              value={passengerEmail}
              onChange={(e) => setPassengerEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)]"
            />
          </div>
        </div>

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-[var(--fc-border)]">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 py-2 text-base font-semibold text-[var(--fc-text)] bg-[var(--fc-surface-alt)] hover:opacity-90 rounded-xl transition-opacity"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[48px] px-6 py-2 text-base font-bold text-[var(--fc-primary-fg)] bg-[var(--fc-primary)] hover:opacity-90 rounded-xl transition-opacity"
          >
            {initialBout ? 'Save changes' : 'Save trip'}
          </button>
        </div>
      </form>
    </div>
  );
};
