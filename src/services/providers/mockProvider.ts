import { findAirportByIata } from '../../data/airports';
import { buildAirlineSearchUrl } from '../../lib/flightNormalization';
import { AlternateFlight, Bout, HotelOption } from '../../types/flightClub';
import { FlightDataProvider, FlightStatusUpdate } from './flightDataProvider';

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
  providerName = 'Sample Flight Data (Demo Mode)';

  async getFlightStatus(bout: Bout): Promise<FlightStatusUpdate> {
    const now = new Date().toISOString();
    const delay = bout.arrivalDelayMinutes ?? bout.delayMinutes ?? 0;
    return {
      status: bout.status,
      delayMinutes: delay,
      arrivalDelayMinutes: delay,
      departureDelayMinutes: bout.departureDelayMinutes ?? delay,
      reason: bout.reason,
      newDeparture:
        delay > 0
          ? addMinutesToTime(bout.scheduledDeparture, delay)
          : bout.scheduledDeparture,
      newArrival:
        delay > 0
          ? addMinutesToTime(bout.scheduledArrival, delay)
          : bout.scheduledArrival,
      missedConnection: bout.missedConnection,
      terminal: bout.terminal || '5',
      gate: bout.gate || 'B14',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: this.providerName,
        lastCheckedAt: now,
        rawStatus:
          bout.status === 'canceled'
            ? 'canceled'
            : bout.status === 'diverted'
              ? 'diverted'
              : bout.status === 'delayed'
                ? 'delayed'
                : 'scheduled',
        delayBasis: delay > 0 ? 'arrival' : 'none',
        arrivalDelayMinutes: delay,
        departureDelayMinutes: bout.departureDelayMinutes ?? delay,
        terminal: bout.terminal || '5',
      },
    };
  }

  async getAlternateFlights(bout: Bout): Promise<AlternateFlight[]> {
    const orig = bout.origin.iata;
    const dest = bout.destination.iata;
    const baseDep = bout.newDeparture || bout.scheduledDeparture || '14:30';
    const isLateNight = Number(baseDep.split(':')[0]) >= 22;

    if (bout.flightNumber.toUpperCase() === 'EMPTY99' || isLateNight) {
      return [];
    }

    const hubAirport =
      orig === 'LHR' || dest === 'LHR'
        ? 'AMS'
        : orig === 'DEL' || orig === 'BOM'
          ? 'BLR'
          : orig === 'CDG'
            ? 'MUC'
            : 'DEN';

    const partnerCode =
      orig === 'LHR' ? 'VS' : orig === 'DEL' ? 'AI' : 'DL';
    const partnerAirline =
      orig === 'LHR'
        ? 'Virgin Atlantic'
        : orig === 'DEL'
          ? 'Air India'
          : 'Delta Air Lines';

    return [
      {
        id: 'sample-alt-1',
        airline: bout.airline,
        airlineCode: bout.airlineCode,
        flightNumber: `${bout.airlineCode}${Math.floor(200 + (orig.charCodeAt(0) % 700))}`,
        departureAirportIata: orig,
        arrivalAirportIata: dest,
        isNearbyAirport: false,
        departureTime: addMinutesToTime(baseDep, 95),
        arrivalTime: addMinutesToTime(bout.scheduledArrival, 105),
        durationMinutes: 215,
        stops: 0,
        stopAirports: [],
        isSameAirline: true,
        isPartner: false,
        tag: 'Earliest',
        estimatedOutOfPocketUsd: 380,
        checkPriceUrl: buildAirlineSearchUrl(bout.airlineCode, orig, dest, bout.date),
        rationale: `Sample nonstop flight on ${bout.airline} from ${orig} to ${dest}. Ask the airline desk to move you to this flight for free.`,
        dataSource: 'sample',
      },
      {
        id: 'sample-alt-2',
        airline: partnerAirline,
        airlineCode: partnerCode,
        flightNumber: orig === 'LHR' ? 'VS045' : orig === 'DEL' ? 'AI805' : 'DL118',
        departureAirportIata: orig,
        arrivalAirportIata: dest,
        isNearbyAirport: false,
        departureTime: addMinutesToTime(baseDep, 145),
        arrivalTime: addMinutesToTime(bout.scheduledArrival, 160),
        durationMinutes: 225,
        stops: 0,
        stopAirports: [],
        isSameAirline: false,
        isPartner: true,
        tag: 'Fewest stops',
        estimatedOutOfPocketUsd: 310,
        checkPriceUrl: buildAirlineSearchUrl(partnerCode, orig, dest, bout.date),
        rationale: `Sample direct flight from ${orig} to ${dest}. Check open seats directly with the airline.`,
        dataSource: 'sample',
      },
      {
        id: 'sample-alt-3',
        airline: orig === 'DEL' ? 'IndiGo' : 'Lufthansa',
        airlineCode: orig === 'DEL' ? '6E' : 'LH',
        flightNumber: orig === 'DEL' ? '6E512' : 'LH905',
        departureAirportIata: orig,
        arrivalAirportIata: dest,
        isNearbyAirport: false,
        departureTime: addMinutesToTime(baseDep, 110),
        arrivalTime: addMinutesToTime(bout.scheduledArrival, 255),
        durationMinutes: 315,
        stops: 1,
        stopAirports: [hubAirport],
        connectionMinutes: 45,
        estimatedOutOfPocketUsd: 145,
        isSameAirline: false,
        isPartner: false,
        tag: 'Fewest stops',
        checkPriceUrl: buildAirlineSearchUrl(
          orig === 'DEL' ? '6E' : 'LH',
          orig,
          dest,
          bout.date
        ),
        rationale: `Sample one-stop flight connecting through ${hubAirport}. Check price and seats with the airline.`,
        dataSource: 'sample',
      },
      {
        id: 'sample-alt-4',
        airline: bout.airline,
        airlineCode: bout.airlineCode,
        flightNumber: `${bout.airlineCode}802`,
        departureAirportIata: orig,
        arrivalAirportIata: dest,
        isNearbyAirport: false,
        departureTime: addMinutesToTime(baseDep, 240),
        arrivalTime: addMinutesToTime(bout.scheduledArrival, 240),
        durationMinutes: 205,
        stops: 0,
        stopAirports: [],
        isSameAirline: true,
        isPartner: false,
        tag: 'Same airline',
        estimatedOutOfPocketUsd: 340,
        checkPriceUrl: buildAirlineSearchUrl(bout.airlineCode, orig, dest, bout.date),
        rationale:
          'Sample direct evening flight on your same airline. Easy to ask for at the airline help desk.',
        dataSource: 'sample',
      },
    ];
  }

  async getNearbyHotels(bout: Bout): Promise<HotelOption[]> {
    const city = bout.origin.city;
    const iata = bout.origin.iata;
    const mapsQuery = encodeURIComponent(`Hotels near ${iata} ${city}`);
    return [
      {
        id: 'sample-hotel-1',
        name: `Hilton Garden Inn ${iata} Terminal`,
        distanceKm: 0.4,
        distanceLabel: '5-minute walk through covered walkway',
        address: `${iata} Terminal Perimeter, ${city}`,
        checkPriceUrl: `https://www.google.com/travel/hotels?q=${mapsQuery}`,
        googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`,
        rating: 4.3,
        hasShuttle: true,
        notes: `Sample hotel option near ${city} airport. Ask for an itemized receipt (showing each charge) if paying yourself.`,
        dataSource: 'sample',
      },
      {
        id: 'sample-hotel-2',
        name: `Premier Airport Stay ${city}`,
        distanceKm: 2.1,
        distanceLabel: '8-minute shuttle bus (every 15 minutes)',
        address: `Airport North Road, ${city}`,
        checkPriceUrl: `https://www.google.com/travel/hotels?q=${mapsQuery}`,
        googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`,
        rating: 4.0,
        hasShuttle: true,
        notes: 'Sample hotel option. Airlines usually reimburse reasonably priced standard rooms for overnight delays.',
        dataSource: 'sample',
      },
      {
        id: 'sample-hotel-3',
        name: `Marriott ${iata} Perimeter`,
        distanceKm: 3.4,
        distanceLabel: '12-minute taxi or airport shuttle bus',
        address: `${city} Airport Boulevard`,
        checkPriceUrl: `https://www.google.com/travel/hotels?q=${mapsQuery}`,
        googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`,
        rating: 4.4,
        hasShuttle: true,
        notes: 'Sample hotel option. Front desk open 24 hours.',
        dataSource: 'sample',
      },
    ];
  }
}

export function createSampleBouts(): Bout[] {
  const lhr = findAirportByIata('LHR')!;
  const jfk = findAirportByIata('JFK')!;
  const cdg = findAirportByIata('CDG')!;
  const fco = findAirportByIata('FCO')!;
  const del = findAirportByIata('DEL')!;
  const bom = findAirportByIata('BOM')!;
  const ord = findAirportByIata('ORD')!;
  const sfo = findAirportByIata('SFO')!;
  const now = new Date().toISOString();
  const today = new Date().toISOString().slice(0, 10);
  const deadline = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);

  return [
    {
      id: 'bout-sample-ba177',
      isSample: true,
      airline: 'British Airways',
      airlineCode: 'BA',
      flightNumber: 'BA177',
      date: today,
      scheduledDeparture: '13:05',
      scheduledArrival: '16:10',
      origin: lhr,
      destination: jfk,
      bookingReference: 'K9P4MX',
      cabinClass: 'Economy',
      passengers: 1,
      passengerName: 'Alex Mercer',
      passengerEmail: 'alex.mercer@example.com',
      status: 'canceled',
      delayMinutes: 0,
      arrivalDelayMinutes: 0,
      departureDelayMinutes: 0,
      reason: 'technical',
      newDeparture: '09:30',
      newArrival: '12:35',
      missedConnection: false,
      terminal: '5',
      gate: 'B36',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Sample Flight Data (Demo Mode)',
        lastCheckedAt: now,
        rawStatus: 'canceled',
        delayBasis: 'none',
        arrivalDelayMinutes: 0,
        departureDelayMinutes: 0,
        terminal: '5',
        rawReasonText: 'Sample mechanical issue with a plane sensor.',
      },
      checklistState: {
        'step-1': true,
      },
      gamePlan: null,
      claim: {
        status: 'Draft',
        letterSubject: '',
        letterBody: '',
        submittedDate: '',
        followUpDeadline: deadline,
        notes:
          'Desk staff said there was a mechanical problem with a plane sensor. Remember to ask for written confirmation at Desk 4.',
        history: [
          {
            date: today,
            status: 'Draft',
            note: 'Sample trip added after BA177 was canceled.',
          },
        ],
      },
      receipts: [
        {
          id: 'rcpt-1',
          category: 'Meals',
          description: 'Terminal 5 cafe lunch & water',
          amount: 24.5,
          currency: 'GBP',
          date: today,
        },
        {
          id: 'rcpt-2',
          category: 'Hotel',
          description: 'Hilton Garden Inn LHR overnight room',
          amount: 148.0,
          currency: 'GBP',
          date: today,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bout-sample-af1204',
      isSample: true,
      airline: 'Air France',
      airlineCode: 'AF',
      flightNumber: 'AF1204',
      date: today,
      scheduledDeparture: '10:15',
      scheduledArrival: '12:25',
      origin: cdg,
      destination: fco,
      bookingReference: 'R7V2LQ',
      cabinClass: 'Economy',
      passengers: 2,
      passengerName: 'Alex Mercer',
      passengerEmail: 'alex.mercer@example.com',
      status: 'delayed',
      delayMinutes: 200,
      arrivalDelayMinutes: 200,
      departureDelayMinutes: 195,
      reason: 'operational',
      newDeparture: '13:35',
      newArrival: '15:45',
      missedConnection: false,
      terminal: '2F',
      gate: 'G22',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Sample Flight Data (Demo Mode)',
        lastCheckedAt: now,
        rawStatus: 'delayed',
        delayBasis: 'arrival',
        arrivalDelayMinutes: 200,
        departureDelayMinutes: 195,
        terminal: '2F',
        rawReasonText: 'Sample airline scheduling and turnaround delay.',
      },
      checklistState: {},
      gamePlan: null,
      claim: {
        status: 'Draft',
        letterSubject: '',
        letterBody: '',
        submittedDate: '',
        followUpDeadline: deadline,
        notes: '',
        history: [],
      },
      receipts: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bout-sample-6e2142',
      isSample: true,
      airline: 'IndiGo',
      airlineCode: '6E',
      flightNumber: '6E2142',
      date: today,
      scheduledDeparture: '19:15',
      scheduledArrival: '21:30',
      origin: del,
      destination: bom,
      bookingReference: 'J5W8KN',
      cabinClass: 'Economy',
      passengers: 1,
      passengerName: 'Alex Mercer',
      passengerEmail: 'alex.mercer@example.com',
      status: 'canceled',
      delayMinutes: 0,
      arrivalDelayMinutes: 0,
      departureDelayMinutes: 0,
      reason: 'operational',
      newDeparture: '22:45',
      newArrival: '01:00',
      missedConnection: false,
      terminal: 'T1',
      gate: '18',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Sample Flight Data (Demo Mode)',
        lastCheckedAt: now,
        rawStatus: 'canceled',
        delayBasis: 'none',
        arrivalDelayMinutes: 0,
        departureDelayMinutes: 0,
        terminal: 'T1',
      },
      checklistState: {},
      gamePlan: null,
      claim: {
        status: 'Draft',
        letterSubject: '',
        letterBody: '',
        submittedDate: '',
        followUpDeadline: deadline,
        notes: '',
        history: [],
      },
      receipts: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bout-sample-ua442',
      isSample: true,
      airline: 'United Airlines',
      airlineCode: 'UA',
      flightNumber: 'UA442',
      date: today,
      scheduledDeparture: '17:40',
      scheduledArrival: '20:15',
      origin: ord,
      destination: sfo,
      bookingReference: 'M4N8TZ',
      cabinClass: 'Economy',
      passengers: 1,
      passengerName: 'Alex Mercer',
      passengerEmail: 'alex.mercer@example.com',
      status: 'on_time',
      delayMinutes: 0,
      arrivalDelayMinutes: 0,
      departureDelayMinutes: 0,
      reason: 'unknown',
      newDeparture: '17:40',
      newArrival: '20:15',
      missedConnection: false,
      terminal: '1',
      gate: 'B14',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Sample Flight Data (Demo Mode)',
        lastCheckedAt: now,
        rawStatus: 'scheduled',
        delayBasis: 'none',
        arrivalDelayMinutes: 0,
        departureDelayMinutes: 0,
        terminal: '1',
      },
      checklistState: {},
      gamePlan: null,
      claim: {
        status: 'Draft',
        letterSubject: '',
        letterBody: '',
        submittedDate: '',
        followUpDeadline: deadline,
        notes: '',
        history: [],
      },
      receipts: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
