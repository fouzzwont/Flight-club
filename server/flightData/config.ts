import { AeroDataBoxHosting, DataMode } from './types.ts';

export interface ServerFlightDataConfig {
  dataMode: DataMode;
  apiProvider: AeroDataBoxHosting;
  apiKey: string;
  baseUrl: string;
  rapidApiHost: string;
  dailyLimit: number;
  monthlyLimit: number;
  cacheTtlMs: number;
  configured: boolean;
}

export function getServerFlightDataConfig(): ServerFlightDataConfig {
  const rawMode = String(process.env.DATA_MODE || 'live')
    .trim()
    .toLowerCase();
  const dataMode: DataMode = rawMode === 'demo' ? 'demo' : 'live';

  const rawProvider = String(process.env.AERODATABOX_PROVIDER || 'rapidapi')
    .trim()
    .toLowerCase();
  const apiProvider: AeroDataBoxHosting =
    rawProvider === 'apimarket' || rawProvider === 'api.market'
      ? 'apimarket'
      : 'rapidapi';

  const apiKey = String(process.env.AERODATABOX_API_KEY || '').trim();

  const defaultBaseUrl =
    apiProvider === 'apimarket'
      ? 'https://prod.api.market/api/v1/aedbx/aerodatabox'
      : 'https://aerodatabox.p.rapidapi.com';

  const baseUrl = String(process.env.AERODATABOX_BASE_URL || defaultBaseUrl)
    .trim()
    .replace(/\/+$/, '');

  const rapidApiHost = String(
    process.env.AERODATABOX_HOST || 'aerodatabox.p.rapidapi.com'
  ).trim();

  const dailyLimit = Math.max(
    1,
    Number(process.env.AERODATABOX_DAILY_LIMIT || 100) || 100
  );
  const monthlyLimit = Math.max(
    1,
    Number(process.env.AERODATABOX_MONTHLY_LIMIT || 2500) || 2500
  );

  return {
    dataMode,
    apiProvider,
    apiKey,
    baseUrl,
    rapidApiHost,
    dailyLimit,
    monthlyLimit,
    cacheTtlMs: 5 * 60 * 1000, // 5 minutes
    configured: Boolean(apiKey),
  };
}
