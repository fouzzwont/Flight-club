import { UserSettingsSchema } from '../lib/schemas';
import { getSystemDefaultTheme, normalizeTheme } from '../lib/themes';
import { Bout, FlightClubState, UserSettings } from '../types/flightClub';

const STORAGE_KEY = 'flight_club_state_v1';
const OFFLINE_LATEST_TRIP_KEY = 'flight_club_offline_latest_trip_v1';

export interface OfflineLatestTripSnapshot {
  bout: Bout;
  savedAt: string;
}

export const DEFAULT_SETTINGS: UserSettings = {
  homeAirportIata: 'LHR',
  preferredCurrency: 'USD',
  textSize: 'normal',
  theme: getSystemDefaultTheme(),
  language: 'en',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactEmail: '',
};

export const DEFAULT_STATE: FlightClubState = {
  bouts: [],
  activeBoutId: null,
  notifications: [],
  chatsByBoutId: {},
  orders: [],
  hasJoinedClub: false,
  settings: DEFAULT_SETTINGS,
};

export interface StorageService {
  loadState(): FlightClubState | null;
  saveState(state: FlightClubState): boolean;
  clearState(): void;
  saveOfflineLatestTrip(bout: Bout | null): boolean;
  loadOfflineLatestTrip(): OfflineLatestTripSnapshot | null;
  clearOfflineLatestTrip(): void;
}

class LocalStorageService implements StorageService {
  loadState(): FlightClubState | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<FlightClubState>;
      if (!parsed || !Array.isArray(parsed.bouts)) return null;

      const parsedSettings = UserSettingsSchema.safeParse(parsed.settings);
      return {
        bouts: parsed.bouts,
        activeBoutId: parsed.activeBoutId ?? null,
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : [],
        chatsByBoutId:
          parsed.chatsByBoutId && typeof parsed.chatsByBoutId === 'object'
            ? parsed.chatsByBoutId
            : {},
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        hasJoinedClub: Boolean(parsed.hasJoinedClub),
        settings: parsedSettings.success
          ? {
              ...parsedSettings.data,
              theme: normalizeTheme(parsedSettings.data.theme),
            }
          : DEFAULT_SETTINGS,
      };
    } catch {
      return null;
    }
  }

  saveState(state: FlightClubState): boolean {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  clearState(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage cleanup errors
    }
  }

  saveOfflineLatestTrip(bout: Bout | null): boolean {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      if (!bout) {
        window.localStorage.removeItem(OFFLINE_LATEST_TRIP_KEY);
        return true;
      }
      // Trim heavy receipt photo dataUrls if storage quota is tight
      const compactReceipts = (bout.receipts || []).map((r) => ({
        ...r,
        photoDataUrl: undefined,
      }));
      const snapshot: OfflineLatestTripSnapshot = {
        bout: {
          ...bout,
          receipts: compactReceipts,
        },
        savedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(
        OFFLINE_LATEST_TRIP_KEY,
        JSON.stringify(snapshot)
      );
      return true;
    } catch {
      return false;
    }
  }

  loadOfflineLatestTrip(): OfflineLatestTripSnapshot | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const raw = window.localStorage.getItem(OFFLINE_LATEST_TRIP_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as OfflineLatestTripSnapshot;
      if (!parsed?.bout?.id || !parsed?.bout?.origin || !parsed?.bout?.destination) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  clearOfflineLatestTrip(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(OFFLINE_LATEST_TRIP_KEY);
      }
    } catch {
      // Ignore storage cleanup errors
    }
  }
}

export const storageService: StorageService = new LocalStorageService();
