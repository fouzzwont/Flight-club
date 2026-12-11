import {
  AeroDataBoxAirportDepartureItem,
  AeroDataBoxFlightRecord,
} from '../../flightNormalization';

export const onTimeFixture: AeroDataBoxFlightRecord = {
  number: 'BA 177',
  status: 'Expected',
  codeshareStatus: 'IsOperator',
  isCargo: false,
  airline: { name: 'British Airways', iata: 'BA', icao: 'BAW' },
  departure: {
    airport: { iata: 'LHR', name: 'London Heathrow', timeZone: 'Europe/London' },
    scheduledTime: {
      utc: '2026-12-01T13:05Z',
      local: '2026-12-01 13:05+00:00',
    },
    revisedTime: {
      utc: '2026-12-01T13:05Z',
      local: '2026-12-01 13:05+00:00',
    },
    terminal: '5',
    gate: 'B36',
  },
  arrival: {
    airport: {
      iata: 'JFK',
      name: 'New York John F Kennedy',
      timeZone: 'America/New_York',
    },
    scheduledTime: {
      utc: '2026-12-01T21:10Z',
      local: '2026-12-01 16:10-05:00',
    },
    revisedTime: {
      utc: '2026-12-01T21:10Z',
      local: '2026-12-01 16:10-05:00',
    },
    terminal: '8',
  },
  lastUpdatedUtc: '2026-12-01T10:15Z',
};

export const delayedFixture: AeroDataBoxFlightRecord = {
  number: 'AF 1204',
  status: 'Delayed',
  codeshareStatus: 'IsOperator',
  isCargo: false,
  airline: { name: 'Air France', iata: 'AF', icao: 'AFR' },
  departure: {
    airport: {
      iata: 'CDG',
      name: 'Paris Charles de Gaulle',
      timeZone: 'Europe/Paris',
    },
    scheduledTime: {
      utc: '2026-12-01T21:30Z',
      local: '2026-12-01 22:30+01:00',
    },
    revisedTime: {
      utc: '2026-12-02T00:00Z',
      local: '2026-12-02 01:00+01:00',
    },
    terminal: '2F',
    gate: 'F42',
  },
  arrival: {
    airport: {
      iata: 'FCO',
      name: 'Rome Fiumicino',
      timeZone: 'Europe/Rome',
    },
    scheduledTime: {
      utc: '2026-12-01T23:30Z',
      local: '2026-12-02 00:30+01:00',
    },
    revisedTime: {
      utc: '2026-12-02T02:55Z',
      local: '2026-12-02 03:55+01:00',
    },
    terminal: '1',
  },
  delayReason: 'Aircraft technical inspection',
  lastUpdatedUtc: '2026-12-01T21:00Z',
};

export const canceledFixture: AeroDataBoxFlightRecord = {
  number: 'BA 177',
  status: 'Canceled',
  codeshareStatus: 'IsOperator',
  isCargo: false,
  airline: { name: 'British Airways', iata: 'BA', icao: 'BAW' },
  departure: {
    airport: { iata: 'LHR', name: 'London Heathrow', timeZone: 'Europe/London' },
    scheduledTime: {
      utc: '2026-12-01T13:05Z',
      local: '2026-12-01 13:05+00:00',
    },
    terminal: '5',
  },
  arrival: {
    airport: {
      iata: 'JFK',
      name: 'New York John F Kennedy',
      timeZone: 'America/New_York',
    },
    scheduledTime: {
      utc: '2026-12-01T21:10Z',
      local: '2026-12-01 16:10-05:00',
    },
  },
  cancellationReason: 'Operational scheduling',
  lastUpdatedUtc: '2026-12-01T08:00Z',
};

export const divertedFixture: AeroDataBoxFlightRecord = {
  number: 'LH 400',
  status: 'Diverted',
  codeshareStatus: 'IsOperator',
  isCargo: false,
  airline: { name: 'Lufthansa', iata: 'LH', icao: 'DLH' },
  departure: {
    airport: { iata: 'FRA', name: 'Frankfurt Airport', timeZone: 'Europe/Berlin' },
    scheduledTime: {
      utc: '2026-12-01T10:00Z',
      local: '2026-12-01 11:00+01:00',
    },
    runwayTime: {
      utc: '2026-12-01T10:20Z',
      local: '2026-12-01 11:20+01:00',
    },
    terminal: '1',
    gate: 'Z52',
  },
  arrival: {
    airport: { iata: 'BOS', name: 'Boston Logan', timeZone: 'America/New_York' },
    scheduledTime: {
      utc: '2026-12-01T18:45Z',
      local: '2026-12-01 13:45-05:00',
    },
    revisedTime: {
      utc: '2026-12-01T19:30Z',
      local: '2026-12-01 14:30-05:00',
    },
  },
  lastUpdatedUtc: '2026-12-01T18:30Z',
};

export const missingDataFixture: AeroDataBoxFlightRecord = {
  number: '6E 204',
  status: 'Delayed',
  airline: { name: 'IndiGo', iata: '6E', icao: 'IGO' },
  departure: {
    airport: { iata: 'DEL', name: 'Delhi Indira Gandhi', timeZone: 'Asia/Kolkata' },
    scheduledTime: {
      utc: '2026-12-01T04:00Z',
      local: '2026-12-01 09:30+05:30',
    },
    revisedTime: {
      utc: '2026-12-01T06:15Z',
      local: '2026-12-01 11:45+05:30',
    },
  },
  arrival: {
    airport: { iata: 'BOM', name: 'Mumbai Chhatrapati Shivaji', timeZone: 'Asia/Kolkata' },
    scheduledTime: {
      utc: '2026-12-01T06:10Z',
      local: '2026-12-01 11:40+05:30',
    },
    revisedTime: {
      utc: '2026-12-01T08:20Z',
      local: '2026-12-01 13:50+05:30',
    },
  },
};

export const codeshareFixture: AeroDataBoxFlightRecord = {
  number: 'AA 6123',
  status: 'Expected',
  codeshareStatus: 'IsCodeshared',
  airline: { name: 'American Airlines', iata: 'AA', icao: 'AAL' },
  operatingAirline: { name: 'British Airways', iata: 'BA', icao: 'BAW' },
  departure: {
    airport: { iata: 'LHR', name: 'London Heathrow', timeZone: 'Europe/London' },
    scheduledTime: {
      utc: '2026-12-01T15:00Z',
      local: '2026-12-01 15:00+00:00',
    },
  },
  arrival: {
    airport: { iata: 'JFK', name: 'New York JFK', timeZone: 'America/New_York' },
    scheduledTime: {
      utc: '2026-12-01T23:05Z',
      local: '2026-12-01 18:05-05:00',
    },
  },
};

export const airportDeparturesFixture: {
  lhr: AeroDataBoxAirportDepartureItem[];
  lgw: AeroDataBoxAirportDepartureItem[];
} = {
  lhr: [
    {
      number: 'BA 179',
      status: 'Expected',
      codeshareStatus: 'IsOperator',
      isCargo: false,
      airline: { name: 'British Airways', iata: 'BA' },
      departure: {
        airport: { iata: 'LHR' },
        scheduledTime: { utc: '2026-12-01T16:15Z', local: '2026-12-01 16:15+00:00' },
      },
      arrival: {
        airport: { iata: 'JFK' },
        scheduledTime: { utc: '2026-12-02T00:10Z', local: '2026-12-01 19:10-05:00' },
      },
    },
    {
      number: 'VS 045',
      status: 'Expected',
      codeshareStatus: 'IsOperator',
      isCargo: false,
      airline: { name: 'Virgin Atlantic', iata: 'VS' },
      departure: {
        airport: { iata: 'LHR' },
        scheduledTime: { utc: '2026-12-01T14:20Z', local: '2026-12-01 14:20+00:00' },
      },
      arrival: {
        airport: { iata: 'JFK' },
        scheduledTime: { utc: '2026-12-01T22:25Z', local: '2026-12-01 17:25-05:00' },
      },
    },
    {
      number: 'BA 177',
      status: 'Canceled',
      codeshareStatus: 'IsOperator',
      isCargo: false,
      airline: { name: 'British Airways', iata: 'BA' },
      departure: {
        airport: { iata: 'LHR' },
        scheduledTime: { utc: '2026-12-01T13:05Z', local: '2026-12-01 13:05+00:00' },
      },
      arrival: {
        airport: { iata: 'JFK' },
        scheduledTime: { utc: '2026-12-01T21:10Z', local: '2026-12-01 16:10-05:00' },
      },
    },
    {
      number: 'FX 9901',
      status: 'Expected',
      codeshareStatus: 'IsOperator',
      isCargo: true,
      airline: { name: 'FedEx', iata: 'FX' },
      departure: {
        airport: { iata: 'LHR' },
        scheduledTime: { utc: '2026-12-01T13:30Z', local: '2026-12-01 13:30+00:00' },
      },
      arrival: {
        airport: { iata: 'JFK' },
        scheduledTime: { utc: '2026-12-01T21:00Z', local: '2026-12-01 16:00-05:00' },
      },
    },
  ],
  lgw: [
    {
      number: 'BA 2273',
      status: 'Expected',
      codeshareStatus: 'IsOperator',
      isCargo: false,
      airline: { name: 'British Airways', iata: 'BA' },
      departure: {
        airport: { iata: 'LGW' },
        scheduledTime: { utc: '2026-12-01T15:40Z', local: '2026-12-01 15:40+00:00' },
      },
      arrival: {
        airport: { iata: 'JFK' },
        scheduledTime: { utc: '2026-12-01T23:55Z', local: '2026-12-01 18:55-05:00' },
      },
    },
  ],
};
