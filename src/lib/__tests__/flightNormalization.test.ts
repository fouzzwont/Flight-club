import { afterEach, describe, expect, it, vi } from 'vitest';
import { AeroDataBoxProvider } from '../../../server/flightData/aeroDataBoxProvider';
import { clearQuotaPauseForTests } from '../../../server/flightData/quotaAndCache';
import { FlightProviderError } from '../../../server/flightData/types';
import {
  normalizeAeroDataBoxResponse,
  normalizeAirportDeparturesToAlternates,
  normalizeFlightNumber,
} from '../flightNormalization';
import {
  airportDeparturesFixture,
  canceledFixture,
  codeshareFixture,
  delayedFixture,
  divertedFixture,
  missingDataFixture,
  onTimeFixture,
} from './fixtures/aerodataboxFixtures';

describe('normalizeFlightNumber', () => {
  it('treats 6E 204 and 6E204 identically', () => {
    const a = normalizeFlightNumber('6E 204');
    const b = normalizeFlightNumber('6E204');
    expect(a.valid).toBe(true);
    expect(b.valid).toBe(true);
    expect(a.canonical).toBe('6E204');
    expect(b.canonical).toBe('6E204');
    expect(a.airlineCode).toBe('6E');
  });

  it('normalizes lowercase and hyphenated flight numbers', () => {
    const res = normalizeFlightNumber('ba-177');
    expect(res.valid).toBe(true);
    expect(res.canonical).toBe('BA177');
  });

  it('rejects malformed or empty flight numbers', () => {
    expect(normalizeFlightNumber('').valid).toBe(false);
    expect(normalizeFlightNumber('12345').valid).toBe(false);
  });
});

describe('normalizeAeroDataBoxResponse', () => {
  it('normalizes an on-time flight with terminal and gate', () => {
    const res = normalizeAeroDataBoxResponse(onTimeFixture, {
      requestedFlightNumber: 'BA177',
      requestedDate: '2026-12-01',
      dataSource: 'live',
      providerName: 'AeroDataBox (RapidAPI)',
    });
    expect(res).not.toBeNull();
    expect(res!.uiStatus).toBe('on_time');
    expect(res!.delayMinutes).toBe(0);
    expect(res!.terminal).toBe('5');
    expect(res!.gate).toBe('B36');
    expect(res!.originIata).toBe('LHR');
    expect(res!.destinationIata).toBe('JFK');
  });

  it('calculates arrival delay across midnight and prefers arrival delay over departure delay', () => {
    const res = normalizeAeroDataBoxResponse(delayedFixture, {
      requestedFlightNumber: 'AF1204',
      requestedDate: '2026-12-01',
      dataSource: 'live',
      providerName: 'AeroDataBox (RapidAPI)',
    });
    expect(res).not.toBeNull();
    expect(res!.uiStatus).toBe('delayed');
    expect(res!.departureDelayMinutes).toBe(150);
    expect(res!.arrivalDelayMinutes).toBe(205);
    expect(res!.delayMinutes).toBe(205);
    expect(res!.delayBasis).toBe('arrival');
    expect(res!.reason).toBe('technical');
  });

  it('normalizes canceled flights cleanly', () => {
    const res = normalizeAeroDataBoxResponse(canceledFixture, {
      requestedFlightNumber: 'BA177',
      requestedDate: '2026-12-01',
      dataSource: 'live',
      providerName: 'AeroDataBox (RapidAPI)',
    });
    expect(res!.uiStatus).toBe('canceled');
    expect(res!.rawStatus).toBe('canceled');
    expect(res!.reason).toBe('operational');
  });

  it('captures diverted airport destination', () => {
    const res = normalizeAeroDataBoxResponse(divertedFixture, {
      requestedFlightNumber: 'LH400',
      requestedDate: '2026-12-01',
      destinationIata: 'JFK',
      dataSource: 'live',
      providerName: 'AeroDataBox (RapidAPI)',
    });
    expect(res!.uiStatus).toBe('diverted');
    expect(res!.divertedToIata).toBe('BOS');
  });

  it('handles missing gate, terminal, and reason without inventing values', () => {
    const res = normalizeAeroDataBoxResponse(missingDataFixture, {
      requestedFlightNumber: '6E204',
      requestedDate: '2026-12-01',
      dataSource: 'live',
      providerName: 'AeroDataBox (RapidAPI)',
    });
    expect(res!.terminal).toBe('');
    expect(res!.gate).toBe('');
    expect(res!.reason).toBe('unknown');
    expect(res!.rawReasonText).toBeNull();
    expect(res!.arrivalDelayMinutes).toBe(130);
  });

  it('detects codeshare flights and records the operating carrier', () => {
    const res = normalizeAeroDataBoxResponse(codeshareFixture, {
      requestedFlightNumber: 'AA6123',
      requestedDate: '2026-12-01',
      dataSource: 'live',
      providerName: 'AeroDataBox (RapidAPI)',
    });
    expect(res!.codeshareNote).toContain('British Airways');
  });

  it('detects missed connection risk when layover drops below minimum connecting time', () => {
    const res = normalizeAeroDataBoxResponse(missingDataFixture, {
      requestedFlightNumber: '6E204',
      requestedDate: '2026-12-01',
      connectingFlight: {
        flightNumber: '6E505',
        destinationIata: 'GOI',
        scheduledDeparture: '14:15',
      },
      dataSource: 'live',
      providerName: 'AeroDataBox (RapidAPI)',
    });
    expect(res!.missedConnection).toBe(true);
    expect(res!.missedConnectionDetail).toContain('6E505');
  });
});

describe('normalizeAirportDeparturesToAlternates', () => {
  it('filters out canceled, cargo, and original flights, includes nearby airports, and ranks by arrival time', () => {
    const options = normalizeAirportDeparturesToAlternates(
      [
        { airportIata: 'LHR', items: airportDeparturesFixture.lhr },
        { airportIata: 'LGW', items: airportDeparturesFixture.lgw },
      ],
      {
        originIata: 'LHR',
        destinationIata: 'JFK',
        date: '2026-12-01',
        originalAirlineCode: 'BA',
        originalFlightNumber: 'BA177',
        dataSource: 'live',
      }
    );

    expect(options.map((o) => o.flightNumber)).toEqual([
      'VS045',
      'BA2273',
      'BA179',
    ]);
    expect(options[0].tag).toBe('Earliest');
    expect(options[1].isNearbyAirport).toBe(true);
    expect(options[1].departureAirportIata).toBe('LGW');
    expect(options[2].isSameAirline).toBe(true);
    expect(options[2].checkPriceUrl).toContain('https://');
  });
});

describe('AeroDataBoxProvider error and fallback handling', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearQuotaPauseForTests();
    vi.restoreAllMocks();
  });

  const makeTestConfig = () => ({
    dataMode: 'live' as const,
    apiProvider: 'rapidapi' as const,
    apiKey: 'test-key-not-real',
    baseUrl: 'https://aerodatabox.p.rapidapi.com',
    rapidApiHost: 'aerodatabox.p.rapidapi.com',
    configured: true,
    dailyLimit: 200,
    monthlyLimit: 5000,
    cacheTtlMs: 300_000,
  });

  it('throws FLIGHT_NOT_FOUND cleanly on HTTP 204 without retrying', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const provider = new AeroDataBoxProvider(makeTestConfig);
    await expect(
      provider.getFlightStatus('ZZ9999', '2026-12-01')
    ).rejects.toMatchObject<Partial<FlightProviderError>>({
      code: 'FLIGHT_NOT_FOUND',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws QUOTA_EXCEEDED on HTTP 429 without retry loops', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('Rate limit exceeded', { status: 429 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const provider = new AeroDataBoxProvider(makeTestConfig);
    await expect(
      provider.getFlightStatus('BA178', '2026-12-02')
    ).rejects.toMatchObject<Partial<FlightProviderError>>({
      code: 'QUOTA_EXCEEDED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries up to 2 times on 500 error and throws UPSTREAM_ERROR cleanly when no cache exists', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('Server error', { status: 500 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const provider = new AeroDataBoxProvider(makeTestConfig);
    await expect(
      provider.getFlightStatus('LH401', '2026-12-03')
    ).rejects.toMatchObject<Partial<FlightProviderError>>({
      code: 'UPSTREAM_ERROR',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
