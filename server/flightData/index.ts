import { AeroDataBoxProvider } from './aeroDataBoxProvider.ts';
import { getServerFlightDataConfig } from './config.ts';
import { MockFlightDataProvider } from './mockFlightProvider.ts';
import { FlightDataProvider } from './types.ts';

export * from './types.ts';
export * from './config.ts';
export * from './quotaAndCache.ts';
export { AeroDataBoxProvider } from './aeroDataBoxProvider.ts';
export { MockFlightDataProvider } from './mockFlightProvider.ts';
export { FlightAwareProvider } from './flightAwareProvider.ts';

const liveProvider = new AeroDataBoxProvider();
const mockProvider = new MockFlightDataProvider();

export function getActiveFlightDataProvider(forceDemo = false): FlightDataProvider {
  const cfg = getServerFlightDataConfig();
  if (forceDemo || cfg.dataMode === 'demo' || !cfg.configured) {
    return mockProvider;
  }
  return liveProvider;
}
