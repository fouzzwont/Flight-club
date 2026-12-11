import {
  AeroDataBoxAirportDepartureItem,
  AeroDataBoxFlightRecord,
  NormalizedFlightStatus,
  normalizeAeroDataBoxResponse,
  normalizeFlightNumber,
} from '../../src/lib/flightNormalization.ts';
import { getServerFlightDataConfig, ServerFlightDataConfig } from './config.ts';
import {
  canSpendLiveCall,
  getFreshCached,
  getLastKnown,
  markUpstreamQuotaPause,
  recordLiveApiCall,
  setCachedResult,
} from './quotaAndCache.ts';
import {
  AirportDeparturesResult,
  AirportInfoResult,
  FlightDataProvider,
  FlightProviderError,
  FlightStatusQueryOptions,
} from './types.ts';

function buildAuthHeaders(cfg: ServerFlightDataConfig): Record<string, string> {
  if (cfg.apiProvider === 'apimarket') {
    return {
      Accept: 'application/json',
      'x-api-market-key': cfg.apiKey,
    };
  }
  return {
    Accept: 'application/json',
    'X-RapidAPI-Key': cfg.apiKey,
    'X-RapidAPI-Host': cfg.rapidApiHost,
  };
}

function formatAeroLocalDateTime(dateOrIso: string): string {
  const trimmed = dateOrIso.trim();
  // Already YYYY-MM-DDTHH:mm
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed.slice(0, 16);
  }
  const yyyy = parsed.getUTCFullYear();
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getUTCDate()).padStart(2, '0');
  const hh = String(parsed.getUTCHours()).padStart(2, '0');
  const min = String(parsed.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function splitIntoMax12HourWindows(
  fromIso: string,
  toIso: string
): Array<{ fromLocal: string; toLocal: string }> {
  const startMs = Date.parse(fromIso);
  const endMs = Date.parse(toIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return [
      {
        fromLocal: formatAeroLocalDateTime(fromIso),
        toLocal: formatAeroLocalDateTime(toIso),
      },
    ];
  }

  const maxSpanMs = 11.5 * 60 * 60 * 1000; // safely inside AeroDataBox 12h max
  const windows: Array<{ fromLocal: string; toLocal: string }> = [];
  let cursor = startMs;
  let guard = 0;
  while (cursor < endMs && guard < 2) {
    const nextEnd = Math.min(endMs, cursor + maxSpanMs);
    windows.push({
      fromLocal: formatAeroLocalDateTime(new Date(cursor).toISOString()),
      toLocal: formatAeroLocalDateTime(new Date(nextEnd).toISOString()),
    });
    cursor = nextEnd;
    guard += 1;
  }
  return windows;
}

export class AeroDataBoxProvider implements FlightDataProvider {
  readonly providerName: string;

  constructor(private readonly getConfig = getServerFlightDataConfig) {
    const cfg = this.getConfig();
    this.providerName =
      cfg.apiProvider === 'apimarket'
        ? 'AeroDataBox (API.Market)'
        : 'AeroDataBox (RapidAPI)';
  }

  private async fetchWithRetry<T>(
    url: string,
    cfg: ServerFlightDataConfig,
    maxRetries = 2
  ): Promise<{ status: number; data: T | null }> {
    let attempt = 0;
    let lastErr: unknown = null;

    while (attempt <= maxRetries) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8500);
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: buildAuthHeaders(cfg),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        recordLiveApiCall(1);

        if (response.status === 204) {
          return { status: 204, data: null };
        }
        if (response.status === 404) {
          return { status: 404, data: null };
        }
        if (response.status === 401 || response.status === 403) {
          throw new FlightProviderError(
            'AUTH_ERROR',
            'Flight data provider rejected the server API key.',
            response.status
          );
        }
        if (response.status === 429) {
          markUpstreamQuotaPause(15);
          throw new FlightProviderError(
            'QUOTA_EXCEEDED',
            'Flight data limit reached for now. Showing last known details.',
            429
          );
        }
        if (response.status >= 400 && response.status < 500) {
          const text = await response.text().catch(() => '');
          throw new FlightProviderError(
            'UPSTREAM_ERROR',
            text || `Flight lookup error (${response.status}).`,
            response.status
          );
        }
        if (!response.ok) {
          throw new FlightProviderError(
            'UPSTREAM_ERROR',
            `Flight data server returned ${response.status}.`,
            response.status
          );
        }

        const data = (await response.json()) as T;
        return { status: response.status, data };
      } catch (err) {
        clearTimeout(timeout);
        if (err instanceof FlightProviderError) {
          // Never retry 4xx / auth / quota errors
          if (
            err.code === 'AUTH_ERROR' ||
            err.code === 'QUOTA_EXCEEDED' ||
            (err.status >= 400 && err.status < 500)
          ) {
            throw err;
          }
        }
        lastErr = err;
        if (attempt >= maxRetries) break;
        const backoffMs = 400 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, backoffMs));
        attempt += 1;
      }
    }

    if (lastErr instanceof FlightProviderError) throw lastErr;
    throw new FlightProviderError(
      'UPSTREAM_ERROR',
      lastErr instanceof Error
        ? lastErr.message
        : 'Could not reach the flight data service.',
      502
    );
  }

  async getFlightStatus(
    flightNumber: string,
    date: string,
    options?: FlightStatusQueryOptions
  ): Promise<NormalizedFlightStatus> {
    const parsedNum = normalizeFlightNumber(flightNumber);
    if (!parsedNum.valid) {
      throw new FlightProviderError(
        'INVALID_FLIGHT_NUMBER',
        parsedNum.error || 'Please enter a valid flight number.',
        400
      );
    }

    const cleanDate = String(date || '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      throw new FlightProviderError(
        'UPSTREAM_ERROR',
        'Please provide a valid flight date (YYYY-MM-DD).',
        400
      );
    }

    const cfg = this.getConfig();
    if (!cfg.configured) {
      throw new FlightProviderError(
        'NOT_CONFIGURED',
        'AeroDataBox API key is not set on the server.',
        503
      );
    }

    const cacheKey = `flight:${parsedNum.canonical}:${cleanDate}:${options?.originIata || ''}:${options?.destinationIata || ''}`;
    const fresh = getFreshCached<NormalizedFlightStatus>(cacheKey);
    if (fresh) {
      return {
        ...fresh,
        dataSource: 'cached',
        meta: {
          ...fresh.meta,
          dataSource: 'cached',
        },
      };
    }

    const budget = canSpendLiveCall(cfg.dailyLimit, cfg.monthlyLimit);
    if (!budget.allowed) {
      const lastKnown = getLastKnown<NormalizedFlightStatus>(cacheKey);
      if (lastKnown) {
        return {
          ...lastKnown.value,
          dataSource: 'cached',
          meta: {
            ...lastKnown.value.meta,
            dataSource: 'cached',
            quotaPaused: true,
            lastCheckedAt: lastKnown.savedAtIso,
          },
        };
      }
      throw new FlightProviderError(
        'QUOTA_EXCEEDED',
        budget.reason || 'Live flight quota reached.',
        429
      );
    }

    const encodedNum = encodeURIComponent(parsedNum.canonical);
    const url = `${cfg.baseUrl}/flights/number/${encodedNum}/${cleanDate}?withAircraftImage=false&withLocation=false`;

    try {
      const { status, data } = await this.fetchWithRetry<
        AeroDataBoxFlightRecord[] | AeroDataBoxFlightRecord
      >(url, cfg);

      if (status === 204 || status === 404 || !data) {
        throw new FlightProviderError(
          'FLIGHT_NOT_FOUND',
          `We could not find flight ${parsedNum.display} on ${cleanDate}. Please check the flight number and date.`,
          404
        );
      }

      const normalized = normalizeAeroDataBoxResponse(data, {
        requestedFlightNumber: parsedNum.canonical,
        requestedDate: cleanDate,
        originIata: options?.originIata,
        destinationIata: options?.destinationIata,
        connectingFlight: options?.connectingFlight,
        dataSource: 'live',
        providerName: this.providerName,
      });

      if (!normalized) {
        throw new FlightProviderError(
          'FLIGHT_NOT_FOUND',
          `We could not find flight ${parsedNum.display} on ${cleanDate}.`,
          404
        );
      }

      setCachedResult(cacheKey, normalized, cfg.cacheTtlMs);
      return normalized;
    } catch (err) {
      if (
        err instanceof FlightProviderError &&
        (err.code === 'FLIGHT_NOT_FOUND' ||
          err.code === 'INVALID_FLIGHT_NUMBER' ||
          err.code === 'AUTH_ERROR')
      ) {
        throw err;
      }
      const lastKnown = getLastKnown<NormalizedFlightStatus>(cacheKey);
      if (lastKnown) {
        return {
          ...lastKnown.value,
          dataSource: 'cached',
          meta: {
            ...lastKnown.value.meta,
            dataSource: 'cached',
            quotaPaused: err instanceof FlightProviderError && err.code === 'QUOTA_EXCEEDED',
            lastCheckedAt: lastKnown.savedAtIso,
            errorNotice: err instanceof Error ? err.message : undefined,
          },
        };
      }
      throw err;
    }
  }

  async getAirportDepartures(
    airport: string,
    fromTime: string,
    toTime: string
  ): Promise<AirportDeparturesResult> {
    const code = airport.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      throw new FlightProviderError(
        'AIRPORT_NOT_FOUND',
        'Please provide a 3-letter airport code.',
        400
      );
    }

    const cfg = this.getConfig();
    if (!cfg.configured) {
      throw new FlightProviderError(
        'NOT_CONFIGURED',
        'AeroDataBox API key is not set on the server.',
        503
      );
    }

    const cacheKey = `departures:${code}:${fromTime.slice(0, 13)}:${toTime.slice(0, 13)}`;
    const fresh = getFreshCached<AirportDeparturesResult>(cacheKey);
    if (fresh) {
      return { ...fresh, source: 'cached' };
    }

    const budget = canSpendLiveCall(cfg.dailyLimit, cfg.monthlyLimit);
    if (!budget.allowed) {
      const lastKnown = getLastKnown<AirportDeparturesResult>(cacheKey);
      if (lastKnown) {
        return { ...lastKnown.value, source: 'cached' };
      }
      throw new FlightProviderError(
        'QUOTA_EXCEEDED',
        budget.reason || 'Live flight quota reached.',
        429
      );
    }

    const windows = splitIntoMax12HourWindows(fromTime, toTime);
    const combined: AeroDataBoxAirportDepartureItem[] = [];

    for (const w of windows) {
      const wBudget = canSpendLiveCall(cfg.dailyLimit, cfg.monthlyLimit);
      if (!wBudget.allowed) break;
      const url = `${cfg.baseUrl}/flights/airports/iata/${code}/${encodeURIComponent(
        w.fromLocal
      )}/${encodeURIComponent(
        w.toLocal
      )}?direction=Departure&withLeg=true&withCancelled=false&withCodeshared=false&withCargo=false`;

      const { data } = await this.fetchWithRetry<{
        departures?: AeroDataBoxAirportDepartureItem[];
      }>(url, cfg, 1);
      if (data && Array.isArray(data.departures)) {
        combined.push(...data.departures);
      }
    }

    const result: AirportDeparturesResult = {
      airportIata: code,
      items: combined,
      source: 'live',
      checkedAt: new Date().toISOString(),
    };
    setCachedResult(cacheKey, result, cfg.cacheTtlMs);
    return result;
  }

  async getAirportInfo(code: string): Promise<AirportInfoResult> {
    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(cleanCode)) {
      throw new FlightProviderError(
        'AIRPORT_NOT_FOUND',
        'Please provide a 3-letter airport code.',
        400
      );
    }

    const cfg = this.getConfig();
    if (!cfg.configured) {
      throw new FlightProviderError(
        'NOT_CONFIGURED',
        'AeroDataBox API key is not set on the server.',
        503
      );
    }

    const cacheKey = `airport:${cleanCode}`;
    const fresh = getFreshCached<AirportInfoResult>(cacheKey);
    if (fresh) {
      return { ...fresh, source: 'cached' };
    }

    const budget = canSpendLiveCall(cfg.dailyLimit, cfg.monthlyLimit);
    if (!budget.allowed) {
      const lastKnown = getLastKnown<AirportInfoResult>(cacheKey);
      if (lastKnown) {
        return { ...lastKnown.value, source: 'cached' };
      }
      throw new FlightProviderError(
        'QUOTA_EXCEEDED',
        budget.reason || 'Live flight quota reached.',
        429
      );
    }

    const url = `${cfg.baseUrl}/airports/iata/${cleanCode}`;
    const { status, data } = await this.fetchWithRetry<{
      iata?: string;
      icao?: string;
      shortName?: string;
      fullName?: string;
      municipalityName?: string;
      country?: { code?: string; name?: string };
      timeZone?: string;
      location?: { lat?: number; lon?: number };
    }>(url, cfg, 1);

    if (status === 204 || status === 404 || !data) {
      throw new FlightProviderError(
        'AIRPORT_NOT_FOUND',
        `Airport ${cleanCode} was not found.`,
        404
      );
    }

    const result: AirportInfoResult = {
      iata: (data.iata || cleanCode).toUpperCase(),
      icao: data.icao,
      name: data.fullName || data.shortName || cleanCode,
      city: data.municipalityName || cleanCode,
      country: data.country?.name || data.country?.code || 'Unknown',
      countryCode: data.country?.code,
      timeZone: data.timeZone,
      lat: Number(data.location?.lat ?? 0),
      lon: Number(data.location?.lon ?? 0),
      source: 'live',
    };

    // Airport metadata barely changes — cache for 24h
    setCachedResult(cacheKey, result, 24 * 60 * 60 * 1000);
    return result;
  }
}
