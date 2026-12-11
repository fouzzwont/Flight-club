import { findAirportByIata } from '../data/airports';
import {
  AlternateFlight,
  ConnectingFlightInfo,
  DelayBasis,
  DisruptionReason,
  FlightDataMeta,
  FlightDataSource,
  FlightStatus,
  NormalizedRawFlightStatus,
  RebookTag,
} from '../types/flightClub';

export interface NormalizedFlightNumber {
  valid: boolean;
  canonical: string;
  display: string;
  airlineCode: string;
  numericPart: string;
  error?: string;
}

export interface ParsedAeroTimestamp {
  epochMs: number | null;
  localDate: string;
  localHHMM: string;
  localIso: string;
  utcIso: string;
}

export interface AeroDataBoxTimeObj {
  utc?: string | null;
  local?: string | null;
}

export interface AeroDataBoxEndpointLeg {
  airport?: {
    iata?: string | null;
    icao?: string | null;
    name?: string | null;
    municipalityName?: string | null;
    countryCode?: string | null;
    timeZone?: string | null;
  } | null;
  scheduledTime?: AeroDataBoxTimeObj | string | null;
  revisedTime?: AeroDataBoxTimeObj | string | null;
  predictedTime?: AeroDataBoxTimeObj | string | null;
  runwayTime?: AeroDataBoxTimeObj | string | null;
  terminal?: string | null;
  gate?: string | null;
  checkInDesk?: string | null;
  baggageBelt?: string | null;
  quality?: string[] | null;
}

export interface AeroDataBoxFlightRecord {
  greatCircleDistance?: { km?: number; mile?: number } | null;
  departure?: AeroDataBoxEndpointLeg | null;
  arrival?: AeroDataBoxEndpointLeg | null;
  lastUpdatedUtc?: string | null;
  number?: string | null;
  callSign?: string | null;
  status?: string | null;
  codeshareStatus?: string | null;
  isCargo?: boolean | null;
  airline?: {
    name?: string | null;
    iata?: string | null;
    icao?: string | null;
  } | null;
  operatingAirline?: {
    name?: string | null;
    iata?: string | null;
    icao?: string | null;
  } | null;
  aircraft?: {
    model?: string | null;
    reg?: string | null;
  } | null;
  delayReason?: string | null;
  disruptionReason?: string | null;
  cancellationReason?: string | null;
  statusReason?: string | null;
}

export interface AeroDataBoxAirportDepartureItem {
  movement?: AeroDataBoxEndpointLeg | null;
  departure?: AeroDataBoxEndpointLeg | null;
  arrival?: AeroDataBoxEndpointLeg | null;
  number?: string | null;
  status?: string | null;
  codeshareStatus?: string | null;
  isCargo?: boolean | null;
  airline?: {
    name?: string | null;
    iata?: string | null;
    icao?: string | null;
  } | null;
}

export interface NormalizedFlightStatus {
  flightNumber: string;
  displayFlightNumber: string;
  airline: string;
  airlineCode: string;
  originIata: string;
  originName?: string;
  destinationIata: string;
  destinationName?: string;
  divertedToIata: string | null;
  date: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  newDeparture: string;
  newArrival: string;
  scheduledDepartureUtcMs: number | null;
  estimatedDepartureUtcMs: number | null;
  scheduledArrivalUtcMs: number | null;
  estimatedArrivalUtcMs: number | null;
  rawStatus: NormalizedRawFlightStatus;
  uiStatus: FlightStatus;
  departureDelayMinutes: number | null;
  arrivalDelayMinutes: number | null;
  delayMinutes: number;
  delayBasis: DelayBasis;
  terminal: string;
  gate: string;
  arrivalTerminal?: string;
  arrivalGate?: string;
  reason: DisruptionReason;
  rawReasonText: string | null;
  codeshareNote: string | null;
  missedConnection: boolean;
  missedConnectionDetail: string | null;
  lastUpdated: string;
  dataSource: FlightDataSource;
  providerName: string;
  meta: FlightDataMeta;
}

const CITY_AIRPORT_GROUPS: string[][] = [
  ['LHR', 'LGW', 'STN', 'LTN', 'LCY'],
  ['JFK', 'EWR', 'LGA'],
  ['ORD', 'MDW'],
  ['CDG', 'ORY'],
  ['IAD', 'DCA', 'BWI'],
  ['HND', 'NRT'],
  ['MXP', 'LIN'],
  ['FCO', 'CIA'],
  ['LAX', 'BUR', 'SNA'],
  ['SFO', 'OAK', 'SJC'],
  ['YYZ', 'YTZ'],
  ['MIA', 'FLL'],
];

const AIRLINE_PARTNER_GROUPS: string[][] = [
  // oneworld
  ['BA', 'AA', 'IB', 'EI', 'AY', 'QR', 'CX', 'JL', 'QF'],
  // Star Alliance
  ['LH', 'UA', 'AC', 'LX', 'OS', 'SK', 'NH', 'SQ', 'AI', 'TP'],
  // SkyTeam
  ['AF', 'KL', 'DL', 'AZ', 'VS', 'KE'],
];

const AIRLINE_SEARCH_HOME_URLS: Record<string, string> = {
  BA: 'https://www.britishairways.com/',
  AF: 'https://www.airfrance.com/',
  LH: 'https://www.lufthansa.com/',
  KL: 'https://www.klm.com/',
  FR: 'https://www.ryanair.com/',
  U2: 'https://www.easyjet.com/',
  IB: 'https://www.iberia.com/',
  AI: 'https://www.airindia.com/',
  '6E': 'https://www.goindigo.in/',
  QP: 'https://www.akasaair.com/',
  SG: 'https://www.spicejet.com/',
  UA: 'https://www.united.com/',
  DL: 'https://www.delta.com/',
  AA: 'https://www.aa.com/',
  B6: 'https://www.jetblue.com/',
  WN: 'https://www.southwest.com/',
  AC: 'https://www.aircanada.com/',
  VS: 'https://www.virginatlantic.com/',
  EI: 'https://www.aerlingus.com/',
  LX: 'https://www.swiss.com/',
  EK: 'https://www.emirates.com/',
  QR: 'https://www.qatarairways.com/',
  SQ: 'https://www.singaporeair.com/',
  NH: 'https://www.ana.co.jp/',
};

export function normalizeFlightNumber(raw: string): NormalizedFlightNumber {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '');

  if (!cleaned) {
    return {
      valid: false,
      canonical: '',
      display: '',
      airlineCode: '',
      numericPart: '',
      error: 'Please enter a flight number (for example, BA177 or 6E 204).',
    };
  }

  // Standard IATA (2 alphanumeric chars, e.g. BA, 6E, U2, B6) or ICAO (3 letters, e.g. BAW)
  // followed by 1-4 digits and optional 1 operational letter suffix.
  const iataMatch = /^([A-Z]{2}|[A-Z]\d|\d[A-Z])(\d{1,4}[A-Z]?)$/.exec(cleaned);
  if (iataMatch) {
    const airlineCode = iataMatch[1];
    const numericPart = iataMatch[2];
    const canonical = `${airlineCode}${numericPart}`;
    return {
      valid: true,
      canonical,
      display: `${airlineCode} ${numericPart}`,
      airlineCode,
      numericPart,
    };
  }

  const icaoMatch = /^([A-Z]{3})(\d{1,4}[A-Z]?)$/.exec(cleaned);
  if (icaoMatch) {
    const airlineCode = icaoMatch[1];
    const numericPart = icaoMatch[2];
    const canonical = `${airlineCode}${numericPart}`;
    return {
      valid: true,
      canonical,
      display: `${airlineCode} ${numericPart}`,
      airlineCode,
      numericPart,
    };
  }

  return {
    valid: false,
    canonical: cleaned,
    display: cleaned,
    airlineCode: '',
    numericPart: '',
    error:
      'That does not look like a valid flight number. Try the airline letters and numbers from your ticket, such as BA177 or 6E 204.',
  };
}

export function parseAeroDataBoxTimestamp(
  val?: AeroDataBoxTimeObj | string | null
): ParsedAeroTimestamp {
  if (!val) {
    return {
      epochMs: null,
      localDate: '',
      localHHMM: '',
      localIso: '',
      utcIso: '',
    };
  }

  const utcStr = typeof val === 'string' ? val : val.utc || '';
  const localStr = typeof val === 'string' ? val : val.local || '';

  let epochMs: number | null = null;
  const candidate = utcStr || localStr;
  if (candidate) {
    // AeroDataBox commonly returns "YYYY-MM-DD HH:mmZ" or "YYYY-MM-DD HH:mm+01:00"
    const normalizedIso = candidate.trim().replace(' ', 'T');
    const ms = Date.parse(normalizedIso);
    if (!Number.isNaN(ms)) {
      epochMs = ms;
    }
  }

  let localDate = '';
  let localHHMM = '';
  const localSource = localStr || utcStr;
  if (localSource) {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(localSource.trim());
    if (m) {
      localDate = m[1];
      localHHMM = m[2];
    }
  }

  return {
    epochMs,
    localDate,
    localHHMM,
    localIso: localStr ? localStr.trim().replace(' ', 'T') : '',
    utcIso: utcStr ? utcStr.trim().replace(' ', 'T') : '',
  };
}

export function computeDelayMinutesFromUtc(
  scheduledUtcMs: number | null,
  revisedOrActualUtcMs: number | null
): number | null {
  if (scheduledUtcMs === null || revisedOrActualUtcMs === null) {
    return null;
  }
  const diffMin = Math.round((revisedOrActualUtcMs - scheduledUtcMs) / 60000);
  return diffMin > 0 ? diffMin : 0;
}

export function computeDelayMinutesFromHHMM(
  scheduledHHMM: string,
  actualHHMM: string
): number | null {
  const s = /^(\d{1,2}):(\d{2})$/.exec(scheduledHHMM.trim());
  const a = /^(\d{1,2}):(\d{2})$/.exec(actualHHMM.trim());
  if (!s || !a) return null;
  const sMin = Number(s[1]) * 60 + Number(s[2]);
  const aMin = Number(a[1]) * 60 + Number(a[2]);
  let diff = aMin - sMin;
  // Handle overnight/midnight crossing (e.g. 23:30 scheduled -> 01:15 actual = +105m, not -1335m)
  if (diff < -180) {
    diff += 24 * 60;
  }
  return diff > 0 ? diff : 0;
}

export function computeDurationMinutes(
  depUtcMs: number | null,
  arrUtcMs: number | null,
  depHHMM?: string,
  arrHHMM?: string
): number {
  if (depUtcMs !== null && arrUtcMs !== null) {
    const mins = Math.round((arrUtcMs - depUtcMs) / 60000);
    if (mins > 0 && mins < 24 * 60 * 2) return mins;
  }
  if (depHHMM && arrHHMM) {
    const d = /^(\d{1,2}):(\d{2})$/.exec(depHHMM.trim());
    const a = /^(\d{1,2}):(\d{2})$/.exec(arrHHMM.trim());
    if (d && a) {
      let diff = Number(a[1]) * 60 + Number(a[2]) - (Number(d[1]) * 60 + Number(d[2]));
      if (diff <= 0) diff += 24 * 60;
      return diff;
    }
  }
  return 180;
}

export function detectMissedConnectionRisk(params: {
  estimatedArrivalUtcMs: number | null;
  estimatedArrivalHHMM: string;
  arrivalDate?: string;
  connectingFlight?: ConnectingFlightInfo | null;
  isInternational?: boolean;
}): {
  missedConnection: boolean;
  remainingMinutes: number | null;
  detail: string | null;
} {
  const conn = params.connectingFlight;
  if (!conn || !conn.scheduledDeparture) {
    return { missedConnection: false, remainingMinutes: null, detail: null };
  }

  const mct =
    conn.minimumConnectionMinutes ?? (params.isInternational ? 90 : 60);

  // If we have an arrival HHMM and connecting scheduledDeparture HHMM, compare cleanly
  const arrMatch = /^(\d{1,2}):(\d{2})$/.exec(params.estimatedArrivalHHMM.trim());
  const connMatch = /^(\d{1,2}):(\d{2})$/.exec(conn.scheduledDeparture.trim());
  if (!arrMatch || !connMatch) {
    return { missedConnection: false, remainingMinutes: null, detail: null };
  }

  const arrMin = Number(arrMatch[1]) * 60 + Number(arrMatch[2]);
  const connMin = Number(connMatch[1]) * 60 + Number(connMatch[2]);
  let remaining = connMin - arrMin;
  // If arrival crossed midnight past a late-evening connection (e.g. arrival 00:20, connection was 23:45)
  // vs early-morning next-day connection (arrival 22:30, connection 01:15)
  if (remaining < -720) {
    remaining += 24 * 60;
  } else if (remaining > 720) {
    remaining -= 24 * 60;
  }

  if (remaining < 0) {
    return {
      missedConnection: true,
      remainingMinutes: remaining,
      detail: `Your new arrival leaves you landing after your ${conn.flightNumber || 'connecting flight'} (${conn.scheduledDeparture}) has already left.`,
    };
  }
  if (remaining < mct) {
    return {
      missedConnection: true,
      remainingMinutes: remaining,
      detail: `Only ${remaining} minutes left before your ${conn.flightNumber || 'connecting flight'} (${conn.scheduledDeparture}). Most airports need at least ${mct} minutes to change planes.`,
    };
  }
  return {
    missedConnection: false,
    remainingMinutes: remaining,
    detail: `${remaining} minutes left to make your connecting flight ${conn.flightNumber || ''}.`,
  };
}

function mapRawStatus(
  rawStatusStr?: string | null,
  delayMinutes = 0
): { rawStatus: NormalizedRawFlightStatus; uiStatus: FlightStatus } {
  const s = String(rawStatusStr || '')
    .trim()
    .toLowerCase();

  if (s.includes('cancel')) {
    return { rawStatus: 'canceled', uiStatus: 'canceled' };
  }
  if (s.includes('divert')) {
    return { rawStatus: 'diverted', uiStatus: 'diverted' };
  }
  if (s.includes('delay')) {
    return { rawStatus: 'delayed', uiStatus: 'delayed' };
  }
  if (s.includes('board') || s === 'checkin' || s === 'gateclosed') {
    return {
      rawStatus: 'boarding',
      uiStatus: delayMinutes >= 15 ? 'delayed' : 'on_time',
    };
  }
  if (s.includes('depart') || s.includes('enroute') || s.includes('approach')) {
    return {
      rawStatus: 'departed',
      uiStatus: delayMinutes >= 15 ? 'delayed' : 'on_time',
    };
  }
  if (s.includes('arriv') || s.includes('landed')) {
    return {
      rawStatus: 'arrived',
      uiStatus: delayMinutes >= 15 ? 'delayed' : 'on_time',
    };
  }
  if (s.includes('expect') || s.includes('sched')) {
    return {
      rawStatus: 'scheduled',
      uiStatus: delayMinutes >= 15 ? 'delayed' : 'on_time',
    };
  }
  return {
    rawStatus: 'unknown',
    uiStatus: delayMinutes >= 15 ? 'delayed' : 'on_time',
  };
}

function mapExplicitProviderReason(rawText: string | null): DisruptionReason {
  if (!rawText) return 'unknown';
  const t = rawText.toLowerCase();
  if (t.includes('weather') || t.includes('storm') || t.includes('fog') || t.includes('snow') || t.includes('wind')) {
    return 'weather';
  }
  if (t.includes('atc') || t.includes('air traffic') || t.includes('slot') || t.includes('airspace')) {
    return 'atc';
  }
  if (t.includes('crew') || t.includes('staff') || t.includes('pilot') || t.includes('cabin')) {
    return 'crew';
  }
  if (t.includes('tech') || t.includes('maint') || t.includes('mech') || t.includes('aircraft') || t.includes('engine')) {
    return 'technical';
  }
  if (t.includes('operat') || t.includes('late arriving') || t.includes('turnaround')) {
    return 'operational';
  }
  return 'unknown';
}

export function pickBestAeroDataBoxLeg(
  records: AeroDataBoxFlightRecord[],
  hints?: { originIata?: string; destinationIata?: string }
): AeroDataBoxFlightRecord | null {
  if (!Array.isArray(records) || records.length === 0) return null;
  const orig = hints?.originIata?.toUpperCase();
  const dest = hints?.destinationIata?.toUpperCase();

  if (orig && dest) {
    const exact = records.find(
      (r) =>
        r.departure?.airport?.iata?.toUpperCase() === orig &&
        r.arrival?.airport?.iata?.toUpperCase() === dest
    );
    if (exact) return exact;
  }
  if (orig) {
    const byOrig = records.find(
      (r) => r.departure?.airport?.iata?.toUpperCase() === orig
    );
    if (byOrig) return byOrig;
  }
  if (dest) {
    const byDest = records.find(
      (r) => r.arrival?.airport?.iata?.toUpperCase() === dest
    );
    if (byDest) return byDest;
  }
  const nonCodeshare = records.find(
    (r) => r.codeshareStatus !== 'IsCodeshared' && !r.isCargo
  );
  return nonCodeshare || records[0];
}

export function normalizeAeroDataBoxResponse(
  rawPayload: AeroDataBoxFlightRecord | AeroDataBoxFlightRecord[] | null | undefined,
  options: {
    requestedFlightNumber: string;
    requestedDate: string;
    originIata?: string;
    destinationIata?: string;
    connectingFlight?: ConnectingFlightInfo | null;
    dataSource: FlightDataSource;
    providerName: string;
    checkedAt?: string;
  }
): NormalizedFlightStatus | null {
  const list = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload
      ? [rawPayload]
      : [];
  const rec = pickBestAeroDataBoxLeg(list, {
    originIata: options.originIata,
    destinationIata: options.destinationIata,
  });
  if (!rec) return null;

  const parsedNum = normalizeFlightNumber(
    rec.number || options.requestedFlightNumber
  );
  const canonicalFlightNumber =
    parsedNum.canonical || options.requestedFlightNumber.toUpperCase();

  const depSched = parseAeroDataBoxTimestamp(rec.departure?.scheduledTime);
  const depRevised = parseAeroDataBoxTimestamp(
    rec.departure?.runwayTime ||
      rec.departure?.revisedTime ||
      rec.departure?.predictedTime
  );
  const arrSched = parseAeroDataBoxTimestamp(rec.arrival?.scheduledTime);
  const arrRevised = parseAeroDataBoxTimestamp(
    rec.arrival?.runwayTime ||
      rec.arrival?.revisedTime ||
      rec.arrival?.predictedTime
  );

  let departureDelayMinutes = computeDelayMinutesFromUtc(
    depSched.epochMs,
    depRevised.epochMs
  );
  if (
    departureDelayMinutes === null &&
    depSched.localHHMM &&
    depRevised.localHHMM
  ) {
    departureDelayMinutes = computeDelayMinutesFromHHMM(
      depSched.localHHMM,
      depRevised.localHHMM
    );
  }

  let arrivalDelayMinutes = computeDelayMinutesFromUtc(
    arrSched.epochMs,
    arrRevised.epochMs
  );
  if (
    arrivalDelayMinutes === null &&
    arrSched.localHHMM &&
    arrRevised.localHHMM
  ) {
    arrivalDelayMinutes = computeDelayMinutesFromHHMM(
      arrSched.localHHMM,
      arrRevised.localHHMM
    );
  }

  // Prefer ARRIVAL delay for compensation rules & status display whenever available
  let delayBasis: DelayBasis = 'none';
  let delayMinutes = 0;
  if (arrivalDelayMinutes !== null) {
    delayBasis = 'arrival';
    delayMinutes = arrivalDelayMinutes;
  } else if (departureDelayMinutes !== null) {
    delayBasis = 'departure';
    delayMinutes = departureDelayMinutes;
  }

  const { rawStatus, uiStatus } = mapRawStatus(rec.status, delayMinutes);

  const rawReasonCandidate =
    rec.disruptionReason ||
    rec.delayReason ||
    rec.cancellationReason ||
    rec.statusReason ||
    null;
  const rawReasonText =
    typeof rawReasonCandidate === 'string' && rawReasonCandidate.trim().length > 0
      ? rawReasonCandidate.trim()
      : null;
  const reason: DisruptionReason = rawReasonText
    ? mapExplicitProviderReason(rawReasonText)
    : 'unknown';

  const originIata = (
    rec.departure?.airport?.iata ||
    options.originIata ||
    ''
  ).toUpperCase();
  const actualArrivalIata = (rec.arrival?.airport?.iata || '').toUpperCase();
  const requestedDestIata = (options.destinationIata || actualArrivalIata).toUpperCase();
  const divertedToIata =
    uiStatus === 'diverted' &&
    actualArrivalIata &&
    requestedDestIata &&
    actualArrivalIata !== requestedDestIata
      ? actualArrivalIata
      : uiStatus === 'diverted'
        ? actualArrivalIata || null
        : null;

  const airlineName =
    rec.airline?.name?.trim() ||
    rec.operatingAirline?.name?.trim() ||
    'Airline';
  const airlineCode = (
    rec.airline?.iata ||
    parsedNum.airlineCode ||
    'XX'
  ).toUpperCase();

  let codeshareNote: string | null = null;
  if (
    rec.operatingAirline?.name &&
    rec.operatingAirline.iata &&
    rec.operatingAirline.iata.toUpperCase() !== airlineCode
  ) {
    codeshareNote = `Operated by ${rec.operatingAirline.name} (${rec.operatingAirline.iata.toUpperCase()}). For travel rules, contact the airline operating the plane.`;
  } else if (rec.codeshareStatus === 'IsCodeshared') {
    codeshareNote =
      'This is a codeshare flight (sold by one airline, flown by a partner airline). Check your boarding pass for the operating airline.';
  }

  const scheduledDeparture = depSched.localHHMM || '09:00';
  const scheduledArrival = arrSched.localHHMM || '11:00';
  const newDeparture = depRevised.localHHMM || scheduledDeparture;
  const newArrival = arrRevised.localHHMM || scheduledArrival;

  const originAirport = originIata ? findAirportByIata(originIata) : undefined;
  const destAirport = requestedDestIata
    ? findAirportByIata(requestedDestIata)
    : undefined;
  const isInternational = Boolean(
    originAirport && destAirport && originAirport.country !== destAirport.country
  );

  const connCheck = detectMissedConnectionRisk({
    estimatedArrivalUtcMs: arrRevised.epochMs ?? arrSched.epochMs,
    estimatedArrivalHHMM: newArrival,
    arrivalDate: arrRevised.localDate || arrSched.localDate,
    connectingFlight: options.connectingFlight,
    isInternational,
  });

  const terminal = rec.departure?.terminal
    ? String(rec.departure.terminal).trim()
    : '';
  const gate = rec.departure?.gate ? String(rec.departure.gate).trim() : '';
  const arrivalTerminal = rec.arrival?.terminal
    ? String(rec.arrival.terminal).trim()
    : undefined;
  const arrivalGate = rec.arrival?.gate
    ? String(rec.arrival.gate).trim()
    : undefined;
  const checkedAt = options.checkedAt || new Date().toISOString();

  const meta: FlightDataMeta = {
    dataSource: options.dataSource,
    providerName: options.providerName,
    lastCheckedAt: checkedAt,
    rawStatus,
    delayBasis,
    arrivalDelayMinutes,
    departureDelayMinutes,
    scheduledDepartureLocal: depSched.localIso || undefined,
    estimatedDepartureLocal: depRevised.localIso || undefined,
    scheduledArrivalLocal: arrSched.localIso || undefined,
    estimatedArrivalLocal: arrRevised.localIso || undefined,
    terminal: terminal || undefined,
    arrivalTerminal,
    arrivalGate,
    rawReasonText,
    divertedToIata,
    codeshareNote,
    missedConnectionDetail: connCheck.detail,
  };

  return {
    flightNumber: canonicalFlightNumber,
    displayFlightNumber: parsedNum.display || canonicalFlightNumber,
    airline: airlineName,
    airlineCode,
    originIata,
    originName: rec.departure?.airport?.name || undefined,
    destinationIata: requestedDestIata || actualArrivalIata,
    destinationName: rec.arrival?.airport?.name || undefined,
    divertedToIata,
    date: depSched.localDate || options.requestedDate,
    scheduledDeparture,
    scheduledArrival,
    newDeparture,
    newArrival,
    scheduledDepartureUtcMs: depSched.epochMs,
    estimatedDepartureUtcMs: depRevised.epochMs,
    scheduledArrivalUtcMs: arrSched.epochMs,
    estimatedArrivalUtcMs: arrRevised.epochMs,
    rawStatus,
    uiStatus,
    departureDelayMinutes,
    arrivalDelayMinutes,
    delayMinutes: uiStatus === 'canceled' ? 0 : delayMinutes,
    delayBasis,
    terminal,
    gate,
    arrivalTerminal,
    arrivalGate,
    reason,
    rawReasonText,
    codeshareNote,
    missedConnection: connCheck.missedConnection,
    missedConnectionDetail: connCheck.detail,
    lastUpdated: checkedAt,
    dataSource: options.dataSource,
    providerName: options.providerName,
    meta,
  };
}

export function getNearbyCityAirports(iata: string): string[] {
  const code = iata.trim().toUpperCase();
  const group = CITY_AIRPORT_GROUPS.find((g) => g.includes(code));
  if (!group) return [];
  return group.filter((c) => c !== code);
}

export function arePartnerAirlines(codeA?: string, codeB?: string): boolean {
  if (!codeA || !codeB) return false;
  const a = codeA.trim().toUpperCase();
  const b = codeB.trim().toUpperCase();
  if (a === b) return true;
  return AIRLINE_PARTNER_GROUPS.some((g) => g.includes(a) && g.includes(b));
}

export function buildAirlineSearchUrl(
  airlineCode: string | undefined,
  originIata: string,
  destinationIata: string,
  date: string
): string {
  const code = (airlineCode || '').trim().toUpperCase();
  if (code && AIRLINE_SEARCH_HOME_URLS[code]) {
    return AIRLINE_SEARCH_HOME_URLS[code];
  }
  const q = encodeURIComponent(
    `Flights from ${originIata} to ${destinationIata} on ${date}`
  );
  return `https://www.google.com/travel/flights?q=${q}`;
}

export function normalizeAirportDeparturesToAlternates(
  departuresByAirport: Array<{
    airportIata: string;
    items: AeroDataBoxAirportDepartureItem[];
  }>,
  params: {
    originIata: string;
    destinationIata: string;
    date: string;
    afterEpochMs?: number;
    originalAirlineCode?: string;
    originalFlightNumber?: string;
    dataSource: FlightDataSource;
    maxResults?: number;
  }
): AlternateFlight[] {
  const origMain = params.originIata.trim().toUpperCase();
  const destTarget = params.destinationIata.trim().toUpperCase();
  const origFlightNorm = params.originalFlightNumber
    ? normalizeFlightNumber(params.originalFlightNumber).canonical
    : '';
  const origCarrier = (params.originalAirlineCode || '').trim().toUpperCase();

  interface CandidateInternal {
    option: AlternateFlight;
    arrivalSortMs: number;
    departureSortMs: number;
    isNearby: boolean;
  }

  const candidates: CandidateInternal[] = [];
  const seenFlights = new Set<string>();

  for (const batch of departuresByAirport) {
    const depAirport = batch.airportIata.trim().toUpperCase();
    const isNearby = depAirport !== origMain;

    for (const item of batch.items) {
      if (item.isCargo) continue;
      if (item.codeshareStatus === 'IsCodeshared') continue;

      const arrIata = (item.arrival?.airport?.iata || '').toUpperCase();
      if (arrIata !== destTarget) continue;

      const statusLower = String(item.status || '').toLowerCase();
      if (statusLower.includes('cancel')) continue;

      const parsedNum = normalizeFlightNumber(item.number || '');
      if (!parsedNum.valid) continue;
      if (origFlightNorm && parsedNum.canonical === origFlightNorm) continue;

      const depLeg = item.departure || item.movement;
      const depTime = parseAeroDataBoxTimestamp(
        depLeg?.revisedTime || depLeg?.scheduledTime
      );
      const arrTime = parseAeroDataBoxTimestamp(
        item.arrival?.revisedTime || item.arrival?.scheduledTime
      );

      if (
        params.afterEpochMs &&
        depTime.epochMs !== null &&
        depTime.epochMs < params.afterEpochMs
      ) {
        continue;
      }

      const uniqueKey = `${parsedNum.canonical}-${depAirport}-${depTime.localIso || depTime.localHHMM}`;
      if (seenFlights.has(uniqueKey)) continue;
      seenFlights.add(uniqueKey);

      const carrierCode = (
        item.airline?.iata ||
        parsedNum.airlineCode ||
        ''
      ).toUpperCase();
      const isSameAirline = Boolean(origCarrier && carrierCode === origCarrier);
      const isPartner = Boolean(
        !isSameAirline && origCarrier && arePartnerAirlines(origCarrier, carrierCode)
      );

      const durationMinutes = computeDurationMinutes(
        depTime.epochMs,
        arrTime.epochMs,
        depTime.localHHMM,
        arrTime.localHHMM
      );

      const tag: RebookTag = isSameAirline ? 'Same airline' : 'Fewest stops';

      const rationaleParts = [
        isNearby
          ? `Departs from nearby airport ${depAirport} (check ground travel time).`
          : `Scheduled direct flight from ${depAirport} to ${destTarget}.`,
        isSameAirline
          ? 'Same airline as your original ticket — ask the help desk to move you for free.'
          : isPartner
            ? 'Partner airline — ask the airline desk if they can move your booking.'
            : 'Times come from airline schedules. Check with the airline before buying a separate ticket.',
      ];

      candidates.push({
        option: {
          id: `live-${parsedNum.canonical}-${depAirport}`,
          airline: item.airline?.name?.trim() || carrierCode || 'Airline',
          airlineCode: carrierCode,
          flightNumber: parsedNum.canonical,
          departureAirportIata: depAirport,
          arrivalAirportIata: destTarget,
          isNearbyAirport: isNearby,
          departureTime: depTime.localHHMM || '00:00',
          arrivalTime: arrTime.localHHMM || '00:00',
          departureLocalIso: depTime.localIso || undefined,
          arrivalLocalIso: arrTime.localIso || undefined,
          durationMinutes,
          stops: 0,
          stopAirports: [],
          isSameAirline,
          isPartner,
          tag,
          checkPriceUrl: buildAirlineSearchUrl(
            carrierCode,
            depAirport,
            destTarget,
            depTime.localDate || params.date
          ),
          rationale: rationaleParts.join(' '),
          dataSource: params.dataSource,
        },
        arrivalSortMs:
          arrTime.epochMs ??
          (depTime.epochMs !== null
            ? depTime.epochMs + durationMinutes * 60000
            : Number.MAX_SAFE_INTEGER),
        departureSortMs: depTime.epochMs ?? Number.MAX_SAFE_INTEGER,
        isNearby,
      });
    }
  }

  candidates.sort((a, b) => {
    if (a.arrivalSortMs !== b.arrivalSortMs) {
      return a.arrivalSortMs - b.arrivalSortMs;
    }
    if (a.option.stops !== b.option.stops) {
      return a.option.stops - b.option.stops;
    }
    const aPriority = a.option.isSameAirline ? 0 : a.option.isPartner ? 1 : 2;
    const bPriority = b.option.isSameAirline ? 0 : b.option.isPartner ? 1 : 2;
    if (aPriority !== bPriority) return aPriority - bPriority;
    if (a.isNearby !== b.isNearby) return a.isNearby ? 1 : -1;
    return a.departureSortMs - b.departureSortMs;
  });

  const limited = candidates.slice(0, params.maxResults ?? 8).map((c, idx) => ({
    ...c.option,
    tag: (idx === 0
      ? 'Earliest'
      : c.option.isSameAirline
        ? 'Same airline'
        : 'Fewest stops') as RebookTag,
  }));

  return limited;
}
