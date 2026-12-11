import { findAirportByIata } from '../data/airports';
import { getAirportPracticalGuide, AirportPracticalGuide } from './airportPracticalInfo';
import { NormalizedFlightStatus } from './flightNormalization';
import { formatMinutesAsDuration } from './rulesEngine';
import { BookingFlightOffer } from '../types/booking';
import { Airport, Bout, FlightStatus } from '../types/flightClub';

export type CheckpointKind =
  | 'city_transit'
  | 'airport_checkin'
  | 'security_gate'
  | 'in_flight'
  | 'layover_transfer'
  | 'arrival_baggage'
  | 'city_exit';

export type CheckpointState = 'completed' | 'current' | 'upcoming' | 'delayed' | 'canceled';

export type ConnectivityVerdictLevel = 'smooth' | 'moderate' | 'tight';

export interface FlightRouteCheckpoint {
  id: string;
  kind: CheckpointKind;
  title: string;
  locationLine: string;
  terminalLabel?: string;
  gateLabel?: string;
  scheduledTime?: string;
  liveTime?: string;
  delayMinutes?: number;
  durationText: string;
  status: CheckpointState;
  plainSummary: string;
  tips: string[];
  transitOptions?: AirportPracticalGuide['transportOptions'];
  leftLuggage?: AirportPracticalGuide['leftLuggage'];
  mapUrl?: string;
}

export interface LayoverTransferAssessment {
  hub: Airport;
  incomingTerminal: string;
  outgoingTerminal: string;
  connectionMinutes: number;
  estimatedTransferMinutes: number;
  sameTerminal: boolean;
  transferMethod: string;
  verdict: ConnectivityVerdictLevel;
  verdictLabel: string;
  plainAdvice: string;
}

export interface FlightNavigationPlan {
  flightNumber: string;
  airline: string;
  origin: Airport;
  destination: Airport;
  date: string;
  originTerminal: string;
  originTerminalConfirmed: boolean;
  destinationTerminal: string;
  destinationTerminalConfirmed: boolean;
  gate: string;
  flightDurationMinutes: number;
  estimatedDoorToDoorMinutes: number;
  overallStatusText: string;
  currentStageSummary: string;
  currentCheckpointIndex: number;
  progressPercent: number;
  connectivityVerdict: ConnectivityVerdictLevel;
  connectivityVerdictTitle: string;
  connectivityVerdictReason: string;
  layoverAssessment: LayoverTransferAssessment | null;
  checkpoints: FlightRouteCheckpoint[];
}

export type PreviewStageOverride =
  | 'auto'
  | 'before_airport'
  | 'at_airport'
  | 'in_the_air'
  | 'layover'
  | 'arrived';

function subtractMinutesClock(hhmm: string, subtractMins: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const base = Number(hStr) * 60 + Number(mStr);
  if (Number.isNaN(base)) return hhmm;
  const next = ((base - subtractMins) % (24 * 60) + 24 * 60) % (24 * 60);
  const h = Math.floor(next / 60)
    .toString()
    .padStart(2, '0');
  const m = (next % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function addMinutesClock(hhmm: string, addMins: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const base = Number(hStr) * 60 + Number(mStr);
  if (Number.isNaN(base)) return hhmm;
  const next = ((base + addMins) % (24 * 60) + 24 * 60) % (24 * 60);
  const h = Math.floor(next / 60)
    .toString()
    .padStart(2, '0');
  const m = (next % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function computeClockDurationMinutes(dep: string, arr: string): number {
  const [dh, dm] = dep.split(':').map(Number);
  const [ah, am] = arr.split(':').map(Number);
  if ([dh, dm, ah, am].some((n) => Number.isNaN(n))) return 150;
  let diff = ah * 60 + am - (dh * 60 + dm);
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

/**
 * Predicts typical airport terminal for major hubs and carriers when live terminal
 * info is not yet assigned by airport control.
 */
export function getTypicalTerminalForCarrier(
  airportIata: string,
  airlineCode: string,
  isInternationalRoute: boolean
): string {
  const iata = airportIata.toUpperCase();
  const carrier = airlineCode.toUpperCase();

  if (iata === 'DEL') {
    if (isInternationalRoute || ['AI', 'BA', 'LH', 'AF', 'EK', 'QR', 'SQ', 'UA'].includes(carrier)) {
      return '3';
    }
    if (carrier === 'QP') return '1';
    if (carrier === '6E' || carrier === 'SG') return '1 (or T3 — check ticket)';
    return '3';
  }
  if (iata === 'BOM') {
    if (isInternationalRoute || ['AI', 'BA', 'LH', 'EK', 'QR', 'SQ', 'UK'].includes(carrier)) {
      return '2';
    }
    if (carrier === '6E') return '2 (some flights T1)';
    return '1';
  }
  if (iata === 'BLR') {
    if (isInternationalRoute || ['AI', 'BA', 'LH', 'EK', 'QR', 'SQ', 'QP'].includes(carrier)) {
      return '2';
    }
    return '1';
  }
  if (iata === 'LHR') {
    if (['BA', 'IB'].includes(carrier)) return '5';
    if (['VS', 'DL', 'AA', 'EK'].includes(carrier)) return '3';
    if (['QR', 'AF', 'KL'].includes(carrier)) return '4';
    return '2';
  }
  if (iata === 'JFK') {
    if (['AA', 'BA', 'IB', 'QR'].includes(carrier)) return '8';
    if (['DL', 'VS', 'KL', 'EK', 'AI', 'SQ'].includes(carrier)) return '4';
    if (carrier === 'B6') return '5';
    return '1';
  }
  if (iata === 'CDG') {
    if (['AF', 'KL', 'DL', 'BA', 'AI'].includes(carrier)) return '2E';
    return '1';
  }
  if (iata === 'DXB') {
    if (carrier === 'EK') return '3';
    return '1';
  }
  if (iata === 'ORD') {
    if (carrier === 'UA') return '1';
    if (carrier === 'AA') return '3';
    if (carrier === 'DL') return '5';
    return isInternationalRoute ? '5' : '2';
  }
  if (iata === 'FRA') {
    if (['LH', 'UA', 'AI', 'LX'].includes(carrier)) return '1';
    return '2';
  }
  return isInternationalRoute ? 'International Terminal' : 'Main Terminal';
}

export function estimateLayoverTransfer(params: {
  hub: Airport;
  airlineCode: string;
  isFirstLegIntl: boolean;
  isSecondLegIntl: boolean;
  connectionMinutes: number;
}): LayoverTransferAssessment {
  const { hub, airlineCode, isFirstLegIntl, isSecondLegIntl, connectionMinutes } = params;
  const incomingTerminal = getTypicalTerminalForCarrier(hub.iata, airlineCode, isFirstLegIntl);
  const outgoingTerminal = getTypicalTerminalForCarrier(hub.iata, airlineCode, isSecondLegIntl);

  const sameTerminal = incomingTerminal.split(' ')[0] === outgoingTerminal.split(' ')[0];
  const needsPassportCheck = isFirstLegIntl !== isSecondLegIntl;

  let estimatedTransferMinutes = sameTerminal ? 18 : 34;
  if (needsPassportCheck) estimatedTransferMinutes += 18;

  const transferMethod = sameTerminal
    ? needsPassportCheck
      ? `Stay in Terminal ${incomingTerminal} · follow Transfer/Connecting signs & passport check`
      : `Stay inside Terminal ${incomingTerminal} · walk between gates (no bus needed)`
    : `Terminal change (${incomingTerminal} to ${outgoingTerminal}) via airport shuttle/train`;

  const buffer = connectionMinutes - estimatedTransferMinutes;

  let verdict: ConnectivityVerdictLevel = 'smooth';
  let verdictLabel = 'Comfortable connection';
  let plainAdvice = `You have around ${connectionMinutes} minutes between flights, which leaves plenty of time to walk slowly, sit down, or grab a drink.`;

  if (connectionMinutes < 55 || buffer < 15) {
    verdict = 'tight';
    verdictLabel = 'Tight connection';
    plainAdvice = `Only ${connectionMinutes} minutes to transfer (${estimatedTransferMinutes} min typically needed). Walk straight to the next gate on landing and tell cabin crew if your first flight is late.`;
  } else if (connectionMinutes < 95 || buffer < 40) {
    verdict = 'moderate';
    verdictLabel = 'Moderate pace';
    plainAdvice = `About ${connectionMinutes} minutes to connect. Follow Transfer signs first before stopping for food.`;
  }

  return {
    hub,
    incomingTerminal,
    outgoingTerminal,
    connectionMinutes,
    estimatedTransferMinutes,
    sameTerminal,
    transferMethod,
    verdict,
    verdictLabel,
    plainAdvice,
  };
}

function buildAirportMapsUrl(airport: Airport, suffix = ''): string {
  const q = `${airport.name} (${airport.iata}) ${suffix}`.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function resolveCurrentStageFromStatus(params: {
  uiStatus: FlightStatus;
  hasLayover: boolean;
  override?: PreviewStageOverride;
  stageHint?: string;
}): number {
  const { uiStatus, hasLayover, override, stageHint } = params;
  const totalCheckpoints = hasLayover ? 7 : 6;
  const arrivalIndex = totalCheckpoints - 2; // arrival_baggage
  const inFlightIndex = 3;

  if (override && override !== 'auto') {
    switch (override) {
      case 'before_airport':
        return 0;
      case 'at_airport':
        return 2;
      case 'in_the_air':
        return inFlightIndex;
      case 'layover':
        return hasLayover ? 4 : inFlightIndex;
      case 'arrived':
        return arrivalIndex;
    }
  }

  if (stageHint) {
    const h = stageHint.toLowerCase();
    if (h.includes('arrived') || h.includes('landed')) return arrivalIndex;
    if (h.includes('air') || h.includes('enroute') || h.includes('departed')) {
      return inFlightIndex;
    }
    if (h.includes('boarding')) return 2;
  }

  if (uiStatus === 'on_time') {
    return 1; // Ready at Check-in / Terminal stage before takeoff
  }
  return 2; // Gate / Departure delay or disruption focus
}

function buildPlanFromNormalized(input: {
  flightNumber: string;
  airline: string;
  airlineCode: string;
  origin: Airport;
  destination: Airport;
  date: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  liveDeparture?: string;
  liveArrival?: string;
  delayMinutes?: number;
  uiStatus: FlightStatus;
  originTerminalHint?: string;
  destinationTerminalHint?: string;
  gateHint?: string;
  stops?: number;
  stopAirports?: string[];
  connectionMinutes?: number;
  stageHint?: string;
  previewOverride?: PreviewStageOverride;
  plainReliabilityLine?: string;
}): FlightNavigationPlan {
  const isInternational = input.origin.country !== input.destination.country;
  const originTerminalConfirmed = Boolean(input.originTerminalHint?.trim());
  const originTerminal =
    input.originTerminalHint?.trim() ||
    getTypicalTerminalForCarrier(input.origin.iata, input.airlineCode, isInternational);

  const destinationTerminalConfirmed = Boolean(input.destinationTerminalHint?.trim());
  const destinationTerminal =
    input.destinationTerminalHint?.trim() ||
    getTypicalTerminalForCarrier(input.destination.iata, input.airlineCode, isInternational);

  const gate =
    input.gateHint && input.gateHint !== 'To be announced'
      ? input.gateHint
      : 'Assigned ~90 min before flight';

  const delayMins = Math.max(0, input.delayMinutes || 0);
  const flightDurationMinutes = computeClockDurationMinutes(
    input.scheduledDeparture,
    input.scheduledArrival
  );

  const originGuide = getAirportPracticalGuide(input.origin);
  const destGuide = getAirportPracticalGuide(input.destination);

  const hubIata = input.stopAirports?.[0];
  const hubAirport = hubIata ? findAirportByIata(hubIata) : undefined;
  const hasLayover = Boolean(input.stops && input.stops > 0 && hubAirport);

  const layoverAssessment =
    hasLayover && hubAirport
      ? estimateLayoverTransfer({
          hub: hubAirport,
          airlineCode: input.airlineCode,
          isFirstLegIntl: input.origin.country !== hubAirport.country,
          isSecondLegIntl: hubAirport.country !== input.destination.country,
          connectionMinutes: input.connectionMinutes || 65,
        })
      : null;

  const arriveBufferMins = isInternational ? 150 : 105;
  const leaveCityBufferMins = arriveBufferMins + 40;

  const arriveAirportClock = subtractMinutesClock(input.scheduledDeparture, arriveBufferMins);
  const leaveCityClock = subtractMinutesClock(input.scheduledDeparture, leaveCityBufferMins);
  const boardingStartClock = subtractMinutesClock(
    input.liveDeparture || input.scheduledDeparture,
    40
  );
  const bagsReadyClock = addMinutesClock(
    input.liveArrival || input.scheduledArrival,
    25
  );
  const cityArrivalClock = addMinutesClock(
    input.liveArrival || input.scheduledArrival,
    65
  );

  const effectiveDep = input.liveDeparture || input.scheduledDeparture;
  const effectiveArr = input.liveArrival || input.scheduledArrival;

  const isCanceled = input.uiStatus === 'canceled';
  const currentIdx = resolveCurrentStageFromStatus({
    uiStatus: input.uiStatus,
    hasLayover,
    override: input.previewOverride,
    stageHint: input.stageHint,
  });

  const stepState = (idx: number, sensitiveToDelay = false): CheckpointState => {
    if (isCanceled && idx >= 2) return 'canceled';
    if (idx < currentIdx) return 'completed';
    if (idx === currentIdx) {
      if (sensitiveToDelay && delayMins >= 15) return 'delayed';
      return 'current';
    }
    if (sensitiveToDelay && delayMins >= 15) return 'delayed';
    return 'upcoming';
  };

  const checkpoints: FlightRouteCheckpoint[] = [
    {
      id: 'city-to-airport',
      kind: 'city_transit',
      title: `Travel to ${input.origin.city} Airport (${input.origin.iata})`,
      locationLine: `${input.origin.city} → Terminal ${originTerminal}`,
      terminalLabel: `Terminal ${originTerminal}`,
      scheduledTime: leaveCityClock,
      durationText: originGuide.transportOptions[0]?.duration || '25–45 min transit',
      status: stepState(0),
      plainSummary: `Leave home or your hotel around ${leaveCityClock} so you reach Terminal ${originTerminal} calmly without rushing.`,
      tips: [
        originGuide.paymentsTip,
        ...originGuide.localTips.slice(0, 1),
      ],
      transitOptions: originGuide.transportOptions,
      mapUrl: buildAirportMapsUrl(input.origin, `Terminal ${originTerminal}`),
    },
    {
      id: 'airport-checkin',
      kind: 'airport_checkin',
      title: `Check-in, Bag Drop & Security`,
      locationLine: `${input.origin.name} · Terminal ${originTerminal}${
        originTerminalConfirmed ? ' (Confirmed)' : ' (Typical terminal)'
      }`,
      terminalLabel: `Terminal ${originTerminal}`,
      scheduledTime: arriveAirportClock,
      durationText: `${arriveBufferMins} min before takeoff`,
      status: stepState(1),
      plainSummary: isInternational
        ? 'International flights need passport check and security. Reach the check-in counter 2.5 hours before departure.'
        : 'Domestic flights recommend reaching check-in 1 hour 45 minutes early. Keep photo ID and boarding pass ready.',
      tips: [
        'If you need wheelchair or step-free help, ask at the airline check-in desk — it is free.',
        'Security screening requires liquids in small containers (under 100 ml) and laptops out unless signage says otherwise.',
      ],
      leftLuggage: originGuide.leftLuggage,
      mapUrl: buildAirportMapsUrl(input.origin, `Terminal ${originTerminal} Departures`),
    },
    {
      id: 'departure-gate',
      kind: 'security_gate',
      title: isCanceled
        ? `Departure Canceled · ${input.origin.iata}`
        : `Departure Gate · ${input.origin.iata}`,
      locationLine: `Terminal ${originTerminal} · Gate: ${gate}`,
      terminalLabel: `Terminal ${originTerminal}`,
      gateLabel: gate,
      scheduledTime: input.scheduledDeparture,
      liveTime: effectiveDep !== input.scheduledDeparture ? effectiveDep : undefined,
      delayMinutes: delayMins,
      durationText: `Boarding starts ~${boardingStartClock}`,
      status: stepState(2, true),
      plainSummary: isCanceled
        ? 'This flight is canceled. Use the Rebook me button or Trip Plan to switch to the next departure.'
        : delayMins >= 15
          ? `Running about ${delayMins} minutes behind schedule. Wait comfortably near Terminal ${originTerminal} seating and watch gate screens.`
          : `Boarding typically begins 40 minutes before ${input.scheduledDeparture}. Take your time walking to the gate after security.`,
      tips: [
        `Gate numbers can change up to 60 minutes before boarding — double-check airport screens.`,
        input.plainReliabilityLine || 'Direct departures help keep your day predictable.',
      ],
    },
    {
      id: 'in-the-air',
      kind: 'in_flight',
      title: hasLayover && hubAirport
        ? `Flight to ${hubAirport.city} (${hubAirport.iata}) & Onward Leg`
        : `In the air to ${input.destination.city} (${input.destination.iata})`,
      locationLine: hasLayover && hubAirport
        ? `${input.origin.iata} → ${hubAirport.iata} → ${input.destination.iata}`
        : `${input.origin.iata} → ${input.destination.iata}`,
      scheduledTime: effectiveDep,
      durationText: formatMinutesAsDuration(flightDurationMinutes),
      status: stepState(3, true),
      plainSummary: hasLayover && hubAirport
        ? `Total journey time is ${formatMinutesAsDuration(flightDurationMinutes)}, stopping in ${hubAirport.city} (${hubAirport.iata}).`
        : `Nonstop flight covering ${input.origin.city} to ${input.destination.city} in ${formatMinutesAsDuration(flightDurationMinutes)}.`,
      tips: [
        'Drink water during the flight and stretch your ankles every hour or two.',
        'Keep essential medicines in your cabin bag under the seat, never in checked luggage.',
      ],
    },
  ];

  if (layoverAssessment && hubAirport) {
    checkpoints.push({
      id: 'layover-transfer',
      kind: 'layover_transfer',
      title: `Stop & Terminal Transfer at ${hubAirport.city} (${hubAirport.iata})`,
      locationLine: `Arrive T${layoverAssessment.incomingTerminal} → Next flight T${layoverAssessment.outgoingTerminal}`,
      terminalLabel: layoverAssessment.sameTerminal
        ? `Terminal ${layoverAssessment.incomingTerminal}`
        : `T${layoverAssessment.incomingTerminal} → T${layoverAssessment.outgoingTerminal}`,
      durationText: `${layoverAssessment.connectionMinutes} min layover (~${layoverAssessment.estimatedTransferMinutes} min walk/transfer)`,
      status:
        layoverAssessment.verdict === 'tight'
          ? 'delayed'
          : stepState(4, true),
      plainSummary: layoverAssessment.plainAdvice,
      tips: [
        layoverAssessment.transferMethod,
        'Ask any airport buggy/cart driver in uniform if you want a lift between distant gates.',
      ],
      mapUrl: buildAirportMapsUrl(hubAirport),
    });
  }

  const arrivalIdx = checkpoints.length;
  checkpoints.push({
    id: 'arrival-baggage',
    kind: 'arrival_baggage',
    title: `Arrive at ${input.destination.city} (${input.destination.iata}) & Collect Bags`,
    locationLine: `${input.destination.name} · Terminal ${destinationTerminal}`,
    terminalLabel: `Terminal ${destinationTerminal}`,
    scheduledTime: input.scheduledArrival,
    liveTime: effectiveArr !== input.scheduledArrival ? effectiveArr : undefined,
    delayMinutes: delayMins,
    durationText: `Bags ready ~${bagsReadyClock}`,
    status: stepState(arrivalIdx, true),
    plainSummary: isInternational
      ? `Follow "Arrivals & Passport Control" signs at Terminal ${destinationTerminal}, then check the screen for your flight number to find the baggage belt.`
      : `Follow "Baggage Claim / Exit" signs at Terminal ${destinationTerminal}. Bags usually arrive 15–25 minutes after landing.`,
    tips: [
      'Take a photo of your baggage claim tag before check-in just in case.',
      `Look for official ${input.destination.iata} tourist/airport help desks in the Arrivals hall if you need directions.`,
    ],
    mapUrl: buildAirportMapsUrl(input.destination, `Terminal ${destinationTerminal} Arrivals`),
  });

  const cityExitIdx = checkpoints.length;
  checkpoints.push({
    id: 'airport-to-city',
    kind: 'city_exit',
    title: `Get into ${input.destination.city} from ${input.destination.iata}`,
    locationLine: `Terminal ${destinationTerminal} Arrivals → City Center`,
    scheduledTime: bagsReadyClock,
    liveTime: delayMins >= 15 ? addMinutesClock(bagsReadyClock, delayMins) : undefined,
    durationText: destGuide.transportOptions[0]?.duration || '20–45 min to city',
    status: stepState(cityExitIdx),
    plainSummary: `Reach central ${input.destination.city} around ${cityArrivalClock}. Choose rail or metro to beat road traffic, or use the official Arrivals taxi rank for door-to-door ease.`,
    tips: [destGuide.paymentsTip, ...destGuide.localTips.slice(0, 1)],
    transitOptions: destGuide.transportOptions,
    leftLuggage: destGuide.leftLuggage,
    mapUrl: buildAirportMapsUrl(input.destination, 'Train Metro Station'),
  });

  // Connectivity verdict
  let connectivityVerdict: ConnectivityVerdictLevel = 'smooth';
  let connectivityVerdictTitle = 'Easy route & airport transit';
  let connectivityVerdictReason = `Direct flight into Terminal ${destinationTerminal} with clear rail/taxi links into ${input.destination.city}.`;

  if (isCanceled || delayMins >= 90) {
    connectivityVerdict = 'tight';
    connectivityVerdictTitle = isCanceled
      ? 'Flight canceled — rebooking needed'
      : `Delayed ${delayMins} min — check onward plans`;
    connectivityVerdictReason = isCanceled
      ? 'Check another departure right away before heading to the airport.'
      : `A ${delayMins}-minute delay shifts your arrival and city transit schedule.`;
  } else if (layoverAssessment) {
    connectivityVerdict = layoverAssessment.verdict;
    connectivityVerdictTitle = `${layoverAssessment.verdictLabel} (${layoverAssessment.connectionMinutes} min in ${layoverAssessment.hub.iata})`;
    connectivityVerdictReason = layoverAssessment.plainAdvice;
  } else if (delayMins >= 15) {
    connectivityVerdict = 'moderate';
    connectivityVerdictTitle = `Running ${delayMins} min behind schedule`;
    connectivityVerdictReason = `Wait calmly before heading to the gate; expected departure is ${effectiveDep}.`;
  }

  const totalCheckpointsCount = checkpoints.length;
  const progressPercent = Math.round(
    (Math.min(currentIdx, totalCheckpointsCount - 1) /
      Math.max(1, totalCheckpointsCount - 1)) *
      100
  );

  const doorToDoorMins = flightDurationMinutes + leaveCityBufferMins + 55;
  const overallStatusText = isCanceled
    ? `Canceled · ${input.origin.iata} to ${input.destination.iata}`
    : delayMins >= 15
      ? `${delayMins} min late · Est. total ${formatMinutesAsDuration(doorToDoorMins)}`
      : `On schedule · Est. door-to-door ${formatMinutesAsDuration(doorToDoorMins)}`;

  const activeCheckpoint = checkpoints[Math.min(currentIdx, checkpoints.length - 1)];

  return {
    flightNumber: input.flightNumber,
    airline: input.airline,
    origin: input.origin,
    destination: input.destination,
    date: input.date,
    originTerminal,
    originTerminalConfirmed,
    destinationTerminal,
    destinationTerminalConfirmed,
    gate,
    flightDurationMinutes,
    estimatedDoorToDoorMinutes: doorToDoorMins,
    overallStatusText,
    currentStageSummary: `Current step: ${activeCheckpoint.title}`,
    currentCheckpointIndex: currentIdx,
    progressPercent,
    connectivityVerdict,
    connectivityVerdictTitle,
    connectivityVerdictReason,
    layoverAssessment,
    checkpoints,
  };
}

export function buildNavigationPlanFromOffer(
  offer: BookingFlightOffer,
  previewOverride: PreviewStageOverride = 'auto'
): FlightNavigationPlan {
  return buildPlanFromNormalized({
    flightNumber: offer.flightNumber,
    airline: offer.airline,
    airlineCode: offer.airlineCode,
    origin: offer.origin,
    destination: offer.destination,
    date: offer.date,
    scheduledDeparture: offer.departureTime,
    scheduledArrival: offer.arrivalTime,
    uiStatus: 'on_time',
    delayMinutes: 0,
    stops: offer.stops,
    stopAirports: offer.stopAirports,
    connectionMinutes: offer.connectionMinutes,
    previewOverride,
    plainReliabilityLine: offer.plainReliabilityLine,
  });
}

export function buildNavigationPlanFromBout(
  bout: Bout,
  previewOverride: PreviewStageOverride = 'auto'
): FlightNavigationPlan {
  const connDest = bout.connectingFlight?.destinationIata
    ? findAirportByIata(bout.connectingFlight.destinationIata)
    : undefined;
  const hasRealConnection = Boolean(
    bout.connectingFlight &&
      connDest &&
      connDest.iata !== bout.destination.iata
  );
  const layoverMins =
    hasRealConnection && bout.connectingFlight?.scheduledDeparture
      ? computeClockDurationMinutes(
          bout.newArrival || bout.scheduledArrival,
          bout.connectingFlight.scheduledDeparture
        )
      : undefined;

  return buildPlanFromNormalized({
    flightNumber: bout.flightNumber,
    airline: bout.airline,
    airlineCode: bout.airlineCode,
    origin: bout.origin,
    destination: hasRealConnection && connDest ? connDest : bout.destination,
    date: bout.date,
    scheduledDeparture: bout.scheduledDeparture,
    scheduledArrival: bout.scheduledArrival,
    liveDeparture: bout.newDeparture,
    liveArrival: bout.newArrival,
    delayMinutes: bout.delayMinutes,
    uiStatus: bout.status,
    originTerminalHint: bout.terminal || bout.flightDataMeta?.terminal,
    destinationTerminalHint: bout.flightDataMeta?.arrivalTerminal,
    gateHint: bout.gate,
    stageHint: bout.flightDataMeta?.rawStatus,
    stops: hasRealConnection ? 1 : 0,
    stopAirports: hasRealConnection ? [bout.destination.iata] : undefined,
    connectionMinutes: layoverMins,
    previewOverride,
  });
}

export function buildNavigationPlanFromStatus(
  status: NormalizedFlightStatus,
  date: string,
  previewOverride: PreviewStageOverride = 'auto'
): FlightNavigationPlan {
  const origin =
    findAirportByIata(status.originIata || 'LHR') || {
      iata: status.originIata || 'ORI',
      name: status.originName || `${status.originIata || 'Origin'} Airport`,
      city: status.originIata || 'Origin',
      country: '',
      region: 'OTHER',
      lat: 0,
      lon: 0,
    };
  const destination =
    findAirportByIata(status.destinationIata || 'JFK') || {
      iata: status.destinationIata || 'DST',
      name: status.destinationName || `${status.destinationIata || 'Destination'} Airport`,
      city: status.destinationIata || 'Destination',
      country: '',
      region: 'OTHER',
      lat: 0,
      lon: 0,
    };

  return buildPlanFromNormalized({
    flightNumber: status.flightNumber,
    airline: status.airline,
    airlineCode: status.airlineCode,
    origin,
    destination,
    date,
    scheduledDeparture: status.scheduledDeparture || '09:30',
    scheduledArrival: status.scheduledArrival || '12:30',
    liveDeparture: status.newDeparture,
    liveArrival: status.newArrival,
    delayMinutes: status.delayMinutes,
    uiStatus: status.uiStatus,
    originTerminalHint: status.terminal,
    destinationTerminalHint: status.arrivalTerminal,
    gateHint: status.gate,
    stageHint: status.rawStatus || status.meta.rawStatus,
    previewOverride,
  });
}
