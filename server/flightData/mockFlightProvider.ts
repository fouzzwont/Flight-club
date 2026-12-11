import { findAirportByIata } from '../../src/data/airports.ts';
import {
  AeroDataBoxAirportDepartureItem,
  NormalizedFlightStatus,
  detectMissedConnectionRisk,
  normalizeFlightNumber,
} from '../../src/lib/flightNormalization.ts';
import {
  AirportDeparturesResult,
  AirportInfoResult,
  FlightDataProvider,
  FlightProviderError,
  FlightStatusQueryOptions,
} from './types.ts';

function addMinutesToTime(hhmm: string, addMinutes: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const base = Number(hStr) * 60 + Number(mStr);
  if (Number.isNaN(base)) return hhmm;
  const next = (base + addMinutes + 24 * 60) % (24 * 60);
  const nh = Math.floor(next / 60)
    .toString()
    .padStart(2, '0');
  const nm = (next % 60).toString().padStart(2, '0');
  return `${nh}:${nm}`;
}

export class MockFlightDataProvider implements FlightDataProvider {
  readonly providerName = 'Sample Flight Data (Demo Mode)';

  async getFlightStatus(
    flightNumber: string,
    date: string,
    options?: FlightStatusQueryOptions
  ): Promise<NormalizedFlightStatus> {
    const parsedNum = normalizeFlightNumber(flightNumber);
    if (!parsedNum.valid) {
      throw new FlightProviderError(
        'INVALID_FLIGHT_NUMBER',
        parsedNum.error || 'Invalid flight number.',
        400
      );
    }

    const nowIso = new Date().toISOString();
    const canonical = parsedNum.canonical;
    const isBa177 = canonical === 'BA177';
    const isAf1204 = canonical === 'AF1204';
    const is6e2142 = canonical === '6E2142';

    const orig = (
      options?.originIata ||
      (isBa177 ? 'LHR' : isAf1204 ? 'CDG' : is6e2142 ? 'DEL' : 'ORD')
    ).toUpperCase();
    const dest = (
      options?.destinationIata ||
      (isBa177 ? 'JFK' : isAf1204 ? 'FCO' : is6e2142 ? 'BOM' : 'SFO')
    ).toUpperCase();

    const uiStatus = isBa177 || is6e2142 ? 'canceled' : isAf1204 ? 'delayed' : 'on_time';
    const arrivalDelayMinutes = isAf1204 ? 200 : isBa177 || is6e2142 ? 0 : 0;
    const departureDelayMinutes = isAf1204 ? 190 : 0;
    const scheduledDeparture = isBa177 ? '13:05' : isAf1204 ? '10:15' : '17:40';
    const scheduledArrival = isBa177 ? '16:10' : isAf1204 ? '12:25' : '20:15';
    const newDeparture =
      departureDelayMinutes > 0
        ? addMinutesToTime(scheduledDeparture, departureDelayMinutes)
        : scheduledDeparture;
    const newArrival =
      arrivalDelayMinutes > 0
        ? addMinutesToTime(scheduledArrival, arrivalDelayMinutes)
        : scheduledArrival;

    const connCheck = detectMissedConnectionRisk({
      estimatedArrivalUtcMs: null,
      estimatedArrivalHHMM: newArrival,
      connectingFlight: options?.connectingFlight,
      isInternational: true,
    });

    return {
      flightNumber: canonical,
      displayFlightNumber: parsedNum.display,
      airline: isBa177
        ? 'British Airways'
        : isAf1204
          ? 'Air France'
          : is6e2142
            ? 'IndiGo'
            : 'Sample Airline',
      airlineCode: parsedNum.airlineCode,
      originIata: orig,
      destinationIata: dest,
      divertedToIata: null,
      date: date.slice(0, 10),
      scheduledDeparture,
      scheduledArrival,
      newDeparture,
      newArrival,
      scheduledDepartureUtcMs: null,
      estimatedDepartureUtcMs: null,
      scheduledArrivalUtcMs: null,
      estimatedArrivalUtcMs: null,
      rawStatus:
        uiStatus === 'canceled'
          ? 'canceled'
          : uiStatus === 'delayed'
            ? 'delayed'
            : 'scheduled',
      uiStatus,
      departureDelayMinutes,
      arrivalDelayMinutes,
      delayMinutes: arrivalDelayMinutes,
      delayBasis: uiStatus === 'delayed' ? 'arrival' : 'none',
      terminal: isBa177 ? '5' : isAf1204 ? '2F' : 'T1',
      gate: isBa177 ? 'B36' : isAf1204 ? 'G22' : 'B14',
      reason: isBa177 ? 'technical' : isAf1204 ? 'operational' : 'unknown',
      rawReasonText: isBa177
        ? 'Sample technical issue'
        : isAf1204
          ? 'Sample airline scheduling delay'
          : null,
      codeshareNote: null,
      missedConnection: connCheck.missedConnection,
      missedConnectionDetail: connCheck.detail,
      lastUpdated: nowIso,
      dataSource: 'sample',
      providerName: this.providerName,
      meta: {
        dataSource: 'sample',
        providerName: this.providerName,
        lastCheckedAt: nowIso,
        rawStatus:
          uiStatus === 'canceled'
            ? 'canceled'
            : uiStatus === 'delayed'
              ? 'delayed'
              : 'scheduled',
        delayBasis: uiStatus === 'delayed' ? 'arrival' : 'none',
        arrivalDelayMinutes,
        departureDelayMinutes,
        terminal: isBa177 ? '5' : isAf1204 ? '2F' : 'T1',
        rawReasonText: isBa177
          ? 'Sample technical issue'
          : isAf1204
            ? 'Sample airline scheduling delay'
            : null,
        missedConnectionDetail: connCheck.detail,
      },
    };
  }

  async getAirportDepartures(
    airport: string,
    fromTime: string,
    _toTime: string
  ): Promise<AirportDeparturesResult> {
    const code = airport.trim().toUpperCase();
    const baseDate = fromTime.slice(0, 10) || new Date().toISOString().slice(0, 10);
    const items: AeroDataBoxAirportDepartureItem[] = [
      {
        number: 'BA179',
        status: 'Expected',
        airline: { name: 'British Airways', iata: 'BA' },
        departure: {
          airport: { iata: code },
          scheduledTime: { local: `${baseDate} 15:25+01:00`, utc: `${baseDate}T14:25Z` },
          terminal: '5',
        },
        arrival: {
          airport: { iata: code === 'LHR' ? 'JFK' : code === 'CDG' ? 'FCO' : 'BOM' },
          scheduledTime: { local: `${baseDate} 18:30-04:00`, utc: `${baseDate}T22:30Z` },
        },
      },
      {
        number: 'VS045',
        status: 'Expected',
        airline: { name: 'Virgin Atlantic', iata: 'VS' },
        departure: {
          airport: { iata: code },
          scheduledTime: { local: `${baseDate} 16:40+01:00`, utc: `${baseDate}T15:40Z` },
          terminal: '3',
        },
        arrival: {
          airport: { iata: code === 'LHR' ? 'JFK' : code === 'CDG' ? 'FCO' : 'BOM' },
          scheduledTime: { local: `${baseDate} 19:50-04:00`, utc: `${baseDate}T23:50Z` },
        },
      },
      {
        number: 'AA107',
        status: 'Expected',
        airline: { name: 'American Airlines', iata: 'AA' },
        departure: {
          airport: { iata: code },
          scheduledTime: { local: `${baseDate} 17:15+01:00`, utc: `${baseDate}T16:15Z` },
          terminal: '3',
        },
        arrival: {
          airport: { iata: code === 'LHR' ? 'JFK' : code === 'CDG' ? 'FCO' : 'BOM' },
          scheduledTime: { local: `${baseDate} 20:20-04:00`, utc: `${baseDate}T00:20Z` },
        },
      },
    ];

    return {
      airportIata: code,
      items,
      source: 'sample',
      checkedAt: new Date().toISOString(),
    };
  }

  async getAirportInfo(code: string): Promise<AirportInfoResult> {
    const clean = code.trim().toUpperCase();
    const local = findAirportByIata(clean);
    if (!local) {
      throw new FlightProviderError(
        'AIRPORT_NOT_FOUND',
        `Sample airport ${clean} not found.`,
        404
      );
    }
    return {
      iata: local.iata,
      name: local.name,
      city: local.city,
      country: local.country,
      lat: local.lat,
      lon: local.lon,
      source: 'sample',
    };
  }
}
