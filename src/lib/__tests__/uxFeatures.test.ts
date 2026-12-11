import { beforeEach, describe, expect, it } from 'vitest';
import { storageService } from '../../services/storageService';
import { AlternateFlight, Airport, Bout } from '../../types/flightClub';
import {
  computeOptionInsights,
  rankRebookOptionsBySlider,
} from '../rebookRanking';
import { getTripTrackerInfo } from '../tripTracker';

const BASE_AIRPORT_LHR: Airport = {
  iata: 'LHR',
  name: 'London Heathrow',
  city: 'London',
  country: 'United Kingdom',
  region: 'UK',
  lat: 51.47,
  lon: -0.4543,
};

const BASE_AIRPORT_JFK: Airport = {
  iata: 'JFK',
  name: 'John F. Kennedy International',
  city: 'New York',
  country: 'United States',
  region: 'US',
  lat: 40.6413,
  lon: -73.7781,
};

function makeSampleBout(overrides: Partial<Bout> = {}): Bout {
  return {
    id: 'bout-test-1',
    airline: 'British Airways',
    airlineCode: 'BA',
    flightNumber: 'BA177',
    date: '2026-06-15',
    scheduledDeparture: '10:00',
    scheduledArrival: '13:00',
    origin: BASE_AIRPORT_LHR,
    destination: BASE_AIRPORT_JFK,
    bookingReference: 'XYZ123',
    cabinClass: 'Economy',
    passengers: 1,
    passengerName: 'Pat Taylor',
    passengerEmail: 'pat@example.com',
    status: 'delayed',
    delayMinutes: 190,
    reason: 'operational',
    newDeparture: '13:10',
    newArrival: '16:10',
    missedConnection: false,
    connectingFlight: null,
    terminal: '5',
    gate: 'B34',
    checklistState: {},
    gamePlan: null,
    claim: {
      status: 'Draft',
      letterSubject: '',
      letterBody: '',
      submittedDate: '',
      followUpDeadline: '2026-07-06',
      notes: '',
      history: [],
    },
    receipts: [],
    createdAt: '2026-06-15T08:00:00Z',
    updatedAt: '2026-06-15T09:00:00Z',
    ...overrides,
  };
}

describe('Cheapest vs. calmest slider & option insights', () => {
  const cheapTightFlight: AlternateFlight = {
    id: 'opt-cheap-tight',
    airline: 'Budget Air',
    airlineCode: 'BU',
    flightNumber: 'BU404',
    departureTime: '14:00',
    arrivalTime: '20:30',
    durationMinutes: 390,
    stops: 1,
    stopAirports: ['DUB'],
    connectionMinutes: 45,
    estimatedOutOfPocketUsd: 165,
    isSameAirline: false,
    tag: 'Earliest',
    checkPriceUrl: 'https://www.google.com/travel/flights',
    rationale: 'Lower fare with one connection.',
  };

  const calmDirectFlight: AlternateFlight = {
    id: 'opt-calm-direct',
    airline: 'British Airways',
    airlineCode: 'BA',
    flightNumber: 'BA179',
    departureTime: '15:00',
    arrivalTime: '18:00',
    durationMinutes: 460,
    stops: 0,
    stopAirports: [],
    estimatedOutOfPocketUsd: 380,
    isSameAirline: true,
    tag: 'Same airline',
    checkPriceUrl: 'https://www.google.com/travel/flights',
    rationale: 'Direct same-airline flight.',
  };

  it('produces plain-language reason for tight 45-minute connection', () => {
    const insights = computeOptionInsights(cheapTightFlight, {
      regulation: 'UK261',
    });
    expect(insights.calmReason).toBe('Cheaper, but only 45 minutes to connect');
    expect(insights.calmScore).toBeLessThan(70);
    expect(insights.priceBreakdown.separateTicketValue).toContain('~$165 USD');
    expect(insights.priceBreakdown.ruleProtectionNote).toContain('UK261');
  });

  it('re-sorts live between Cheapest (0) and Calmest (100)', () => {
    const cheapestFirst = rankRebookOptionsBySlider(
      [calmDirectFlight, cheapTightFlight],
      0
    );
    expect(cheapestFirst[0].option.id).toBe('opt-cheap-tight');

    const calmestFirst = rankRebookOptionsBySlider(
      [cheapTightFlight, calmDirectFlight],
      100
    );
    expect(calmestFirst[0].option.id).toBe('opt-calm-direct');
    expect(calmestFirst[0].insights.calmScore).toBeGreaterThan(
      calmestFirst[1].insights.calmScore
    );
    expect(calmestFirst[0].insights.priceBreakdown.deskRebookValue).toContain(
      '$0 extra'
    );
  });
});

describe('TripTracker stages', () => {
  it('maps live rawStatus across Checked in, Boarding, In the air, and Landed', () => {
    const canceled = makeSampleBout({
      status: 'canceled',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Test',
        lastCheckedAt: '2026-06-15T09:00:00Z',
        rawStatus: 'canceled',
        delayBasis: 'none',
        arrivalDelayMinutes: null,
        departureDelayMinutes: null,
      },
    });
    expect(getTripTrackerInfo(canceled).stage).toBe('checked_in');
    expect(getTripTrackerInfo(canceled).disruptionBadge).toBe('Canceled');

    const boarding = makeSampleBout({
      status: 'on_time',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Test',
        lastCheckedAt: '2026-06-15T09:00:00Z',
        rawStatus: 'boarding',
        delayBasis: 'none',
        arrivalDelayMinutes: null,
        departureDelayMinutes: null,
      },
    });
    expect(getTripTrackerInfo(boarding).stage).toBe('boarding');

    const departed = makeSampleBout({
      status: 'on_time',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Test',
        lastCheckedAt: '2026-06-15T09:00:00Z',
        rawStatus: 'departed',
        delayBasis: 'none',
        arrivalDelayMinutes: null,
        departureDelayMinutes: null,
      },
    });
    expect(getTripTrackerInfo(departed).stage).toBe('in_the_air');

    const arrived = makeSampleBout({
      status: 'delayed',
      flightDataMeta: {
        dataSource: 'sample',
        providerName: 'Test',
        lastCheckedAt: '2026-06-15T09:00:00Z',
        rawStatus: 'arrived',
        delayBasis: 'arrival',
        arrivalDelayMinutes: 45,
        departureDelayMinutes: 30,
      },
    });
    expect(getTripTrackerInfo(arrived).stage).toBe('landed');
  });
});

describe('Offline latest trip cache', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      },
      configurable: true,
    });
  });

  it('saves and loads the most recent trip offline while stripping heavy photo blobs', () => {
    const sample = makeSampleBout({
      receipts: [
        {
          id: 'rec-1',
          category: 'Meals',
          amount: 24,
          currency: 'USD',
          date: '2026-06-15',
          description: 'Airport Cafe',
          photoDataUrl: 'data:image/png;base64,HUGE_BLOB',
        },
      ],
    });

    const ok = storageService.saveOfflineLatestTrip(sample);
    expect(ok).toBe(true);

    const loaded = storageService.loadOfflineLatestTrip();
    expect(loaded).not.toBeNull();
    expect(loaded?.bout.flightNumber).toBe('BA177');
    expect(loaded?.bout.gate).toBe('B34');
    expect(loaded?.bout.terminal).toBe('5');
    expect(loaded?.bout.receipts[0]?.description).toBe('Airport Cafe');
    expect(loaded?.bout.receipts[0]?.photoDataUrl).toBeUndefined();
  });
});
