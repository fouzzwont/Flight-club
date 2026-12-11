import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { UserSettingsSchema } from '../lib/schemas';
import { getSystemDefaultTheme, normalizeTheme } from '../lib/themes';
import { BookingOrderSummary, SavedTraveler } from '../types/booking';
import {
  Airport,
  Bout,
  ChatMessage,
  ClaimRecord,
  ClubNotification,
  FlightClubState,
  Receipt,
  UserAccountProfile,
  UserSettings,
} from '../types/flightClub';
import { DEFAULT_SETTINGS } from './storageService';

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`;
}

/**
 * Recursively strip `undefined` properties so Firestore never throws
 * "Unsupported field value: undefined" while preserving arrays and primitives.
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeAirport(ap: Airport): Airport {
  return {
    iata: String(ap.iata || 'LHR').slice(0, 4),
    name: String(ap.name || 'Airport').slice(0, 160),
    city: String(ap.city || 'City').slice(0, 120),
    country: String(ap.country || 'Country').slice(0, 120),
    region: ap.region || 'OTHER',
    lat: Number(ap.lat || 0),
    lon: Number(ap.lon || 0),
  };
}

function sanitizeSavedTravelerEntry(raw: Partial<SavedTraveler>): SavedTraveler {
  const clean: SavedTraveler = {
    fullName: String(raw.fullName || '').slice(0, 120),
    email: String(raw.email || '').slice(0, 200),
    phone: String(raw.phone || '').slice(0, 40),
    seatPreference: raw.seatPreference || 'any',
    bagPreference: raw.bagPreference || 'carry_on_only',
  };
  if (raw.id) clean.id = String(raw.id).slice(0, 64);
  if (raw.relationLabel) clean.relationLabel = String(raw.relationLabel).slice(0, 40);
  if (raw.dateOfBirth) clean.dateOfBirth = String(raw.dateOfBirth).slice(0, 10);
  if (raw.homeAirportIata) {
    clean.homeAirportIata = String(raw.homeAirportIata).toUpperCase().slice(0, 4);
  }
  if (raw.usualOriginIata) {
    clean.usualOriginIata = String(raw.usualOriginIata).toUpperCase().slice(0, 4);
  }
  if (raw.usualDestinationIata) {
    clean.usualDestinationIata = String(raw.usualDestinationIata).toUpperCase().slice(0, 4);
  }
  if (raw.mealPreference) clean.mealPreference = raw.mealPreference;
  if (typeof raw.tripsCount === 'number' && Number.isFinite(raw.tripsCount)) {
    clean.tripsCount = Math.min(10000, Math.max(0, Math.round(raw.tripsCount)));
  }
  return clean;
}

export function sanitizeSettings(settings?: Partial<UserSettings>): UserSettings {
  const parsed = UserSettingsSchema.safeParse(settings || {});
  const s = parsed.success ? parsed.data : DEFAULT_SETTINGS;
  const theme = settings?.theme ? normalizeTheme(settings.theme) : getSystemDefaultTheme();
  const base: UserSettings = {
    homeAirportIata: (s.homeAirportIata || 'LHR').slice(0, 4),
    preferredCurrency: s.preferredCurrency || 'USD',
    textSize: s.textSize || 'normal',
    theme,
    language: s.language || 'en',
    emergencyContactName: (s.emergencyContactName || '').slice(0, 120),
    emergencyContactPhone: (s.emergencyContactPhone || '').slice(0, 40),
    emergencyContactEmail: (s.emergencyContactEmail || '').slice(0, 200),
  };
  if (s.savedTraveler) {
    base.savedTraveler = sanitizeSavedTravelerEntry(s.savedTraveler);
  }
  if (Array.isArray(s.savedTravelers) && s.savedTravelers.length > 0) {
    base.savedTravelers = s.savedTravelers
      .slice(0, 10)
      .map((t) => sanitizeSavedTravelerEntry(t));
    if (!base.savedTraveler) {
      base.savedTraveler = base.savedTravelers[0];
    }
  }
  return base;
}

function sanitizeNotifications(
  notifications?: ClubNotification[]
): ClubNotification[] {
  if (!Array.isArray(notifications)) return [];
  return notifications.slice(0, 40).map((n) =>
    stripUndefinedDeep({
      id: String(n.id || `notif-${Date.now()}`),
      ...(n.boutId ? { boutId: String(n.boutId) } : {}),
      title: String(n.title || '').slice(0, 200),
      message: String(n.message || '').slice(0, 1000),
      severity: n.severity || 'info',
      createdAt: String(n.createdAt || new Date().toISOString()),
      read: Boolean(n.read),
    })
  );
}

function buildTripPayload(uid: string, bout: Bout) {
  const safeId = sanitizeId(bout.id, 'bout');
  const payload: Record<string, unknown> = {
    ownerId: uid,
    id: safeId,
    airline: String(bout.airline || 'Airline').slice(0, 120),
    airlineCode: String(bout.airlineCode || 'XX').slice(0, 4),
    flightNumber: String(bout.flightNumber || 'XX100').slice(0, 16),
    date: String(bout.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    scheduledDeparture: String(bout.scheduledDeparture || '09:00').slice(0, 10),
    scheduledArrival: String(bout.scheduledArrival || '11:00').slice(0, 10),
    origin: sanitizeAirport(bout.origin),
    destination: sanitizeAirport(bout.destination),
    bookingReference: String(bout.bookingReference || '').slice(0, 16),
    cabinClass: bout.cabinClass || 'Economy',
    passengers: Math.min(9, Math.max(1, Math.round(Number(bout.passengers || 1)))),
    passengerName: String(bout.passengerName || '').slice(0, 120),
    passengerEmail: String(bout.passengerEmail || '').slice(0, 200),
    status: bout.status || 'on_time',
    delayMinutes: Math.min(
      10080,
      Math.max(0, Number(bout.delayMinutes || 0))
    ),
    reason: bout.reason || 'unknown',
    missedConnection: Boolean(bout.missedConnection),
    checklistState: stripUndefinedDeep(bout.checklistState || {}),
    gamePlan: bout.gamePlan ? stripUndefinedDeep(bout.gamePlan) : null,
    killingTimePlan: bout.killingTimePlan
      ? stripUndefinedDeep({
          ...bout.killingTimePlan,
          photoDiary: bout.killingTimePlan.photoDiary
            ? Object.fromEntries(
                Object.entries(bout.killingTimePlan.photoDiary)
                  .filter(
                    ([, entry]) =>
                      entry &&
                      typeof entry.dataUrl === 'string' &&
                      entry.dataUrl.length <= 120000
                  )
                  .slice(0, 12)
              )
            : undefined,
        })
      : null,
    returnAlarm: bout.returnAlarm ? stripUndefinedDeep(bout.returnAlarm) : null,
    bookingSummary: bout.bookingSummary ? stripUndefinedDeep(bout.bookingSummary) : null,
  };

  if (bout.isSample !== undefined) {
    payload.isSample = Boolean(bout.isSample);
  }
  if (bout.arrivalDelayMinutes !== undefined) {
    payload.arrivalDelayMinutes = Math.min(
      10080,
      Math.max(0, Number(bout.arrivalDelayMinutes || 0))
    );
  }
  if (bout.departureDelayMinutes !== undefined) {
    payload.departureDelayMinutes = Math.min(
      10080,
      Math.max(0, Number(bout.departureDelayMinutes || 0))
    );
  }
  if (bout.newDeparture !== undefined) {
    payload.newDeparture = String(bout.newDeparture).slice(0, 10);
  }
  if (bout.newArrival !== undefined) {
    payload.newArrival = String(bout.newArrival).slice(0, 10);
  }
  if (bout.terminal !== undefined) {
    payload.terminal = String(bout.terminal).slice(0, 40);
  }
  if (bout.gate !== undefined) {
    payload.gate = String(bout.gate).slice(0, 40);
  }
  if (bout.connectingFlight !== undefined) {
    payload.connectingFlight = bout.connectingFlight
      ? stripUndefinedDeep(bout.connectingFlight)
      : null;
  }
  if (bout.flightDataMeta !== undefined) {
    payload.flightDataMeta = bout.flightDataMeta
      ? stripUndefinedDeep(bout.flightDataMeta)
      : null;
  }

  return payload;
}

function buildClaimPayload(uid: string, tripId: string, claim: ClaimRecord) {
  return {
    ownerId: uid,
    tripId: sanitizeId(tripId, 'bout'),
    status: claim.status || 'Draft',
    letterSubject: String(claim.letterSubject || '').slice(0, 300),
    letterBody: String(claim.letterBody || '').slice(0, 20000),
    submittedDate: String(claim.submittedDate || '').slice(0, 32),
    followUpDeadline: String(claim.followUpDeadline || '').slice(0, 32),
    notes: String(claim.notes || '').slice(0, 4000),
    history: Array.isArray(claim.history)
      ? claim.history.slice(0, 100).map((h) => stripUndefinedDeep(h))
      : [],
  };
}

function buildExpensePayload(uid: string, tripId: string, receipt: Receipt) {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    id: sanitizeId(receipt.id, 'rcpt'),
    tripId: sanitizeId(tripId, 'bout'),
    category: receipt.category || 'Other',
    description: String(receipt.description || 'Expense').slice(0, 300),
    amount: Math.min(1000000, Math.max(0.01, Number(receipt.amount || 0.01))),
    currency: String(receipt.currency || 'USD').slice(0, 3).padEnd(3, 'X'),
    date: String(receipt.date || new Date().toISOString().slice(0, 10)).slice(
      0,
      10
    ),
  };

  if (
    typeof receipt.photoDataUrl === 'string' &&
    receipt.photoDataUrl.length > 0 &&
    receipt.photoDataUrl.length <= 350000
  ) {
    payload.photoDataUrl = receipt.photoDataUrl;
  }

  return payload;
}

function buildMessagePayload(
  uid: string,
  tripId: string,
  message: ChatMessage
) {
  const payload: Record<string, unknown> = {
    ownerId: uid,
    id: sanitizeId(message.id, 'msg'),
    tripId: sanitizeId(tripId, 'bout'),
    role: message.role === 'model' ? 'model' : 'user',
    text: String(message.text || '').slice(0, 20000),
    createdAtIso: String(message.createdAt || new Date().toISOString()).slice(
      0,
      64
    ),
  };
  if (typeof message.simpleText === 'string' && message.simpleText.length > 0) {
    payload.simpleText = message.simpleText.slice(0, 20000);
  }
  return payload;
}

export async function ensureUserProfile(
  user: User,
  options?: {
    displayName?: string;
    acceptedTermsAt?: string;
    onboardingCompleted?: boolean;
  }
): Promise<{ profile: UserAccountProfile; isNewUser: boolean }> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      const profile: UserAccountProfile = {
        uid: user.uid,
        displayName:
          typeof data.displayName === 'string' && data.displayName
            ? data.displayName
            : user.displayName || '',
        email:
          typeof data.email === 'string' && data.email
            ? data.email
            : user.email || '',
        photoURL:
          typeof data.photoURL === 'string'
            ? data.photoURL
            : user.photoURL || undefined,
        onboardingCompleted: Boolean(data.onboardingCompleted),
        acceptedTermsAt:
          typeof data.acceptedTermsAt === 'string'
            ? data.acceptedTermsAt
            : undefined,
        settings: sanitizeSettings(data.settings as Partial<UserSettings>),
        notifications: sanitizeNotifications(
          data.notifications as ClubNotification[]
        ),
      };
      return { profile, isNewUser: false };
    }

    const displayName = (
      options?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Traveler'
    ).slice(0, 120);
    const email = (user.email || '').slice(0, 200);
    const settings = sanitizeSettings();

    const docPayload: Record<string, unknown> = {
      uid: user.uid,
      displayName,
      email,
      onboardingCompleted: Boolean(options?.onboardingCompleted ?? false),
      settings,
      notifications: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (user.photoURL && user.photoURL.length <= 500) {
      docPayload.photoURL = user.photoURL;
    }
    if (options?.acceptedTermsAt) {
      docPayload.acceptedTermsAt = options.acceptedTermsAt.slice(0, 64);
    }

    await setDoc(ref, docPayload);

    return {
      profile: {
        uid: user.uid,
        displayName,
        email,
        photoURL: user.photoURL || undefined,
        onboardingCompleted: Boolean(options?.onboardingCompleted ?? false),
        acceptedTermsAt: options?.acceptedTermsAt,
        settings,
        notifications: [],
      },
      isNewUser: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  patch: Partial<{
    displayName: string;
    email: string;
    photoURL: string;
    onboardingCompleted: boolean;
    acceptedTermsAt: string;
    settings: UserSettings;
    notifications: ClubNotification[];
  }>
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.displayName !== undefined) {
    updatePayload.displayName = patch.displayName.slice(0, 120);
  }
  if (patch.email !== undefined) {
    updatePayload.email = patch.email.slice(0, 200);
  }
  if (patch.photoURL !== undefined && patch.photoURL.length <= 500) {
    updatePayload.photoURL = patch.photoURL;
  }
  if (patch.onboardingCompleted !== undefined) {
    updatePayload.onboardingCompleted = Boolean(patch.onboardingCompleted);
  }
  if (patch.acceptedTermsAt !== undefined) {
    updatePayload.acceptedTermsAt = patch.acceptedTermsAt.slice(0, 64);
  }
  if (patch.settings !== undefined) {
    updatePayload.settings = sanitizeSettings(patch.settings);
  }
  if (patch.notifications !== undefined) {
    updatePayload.notifications = sanitizeNotifications(patch.notifications);
  }

  try {
    await updateDoc(ref, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertTripDoc(uid: string, bout: Bout): Promise<void> {
  const tripId = sanitizeId(bout.id, 'bout');
  const path = `users/${uid}/trips/${tripId}`;
  const ref = doc(db, 'users', uid, 'trips', tripId);
  const payload = buildTripPayload(uid, bout);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _o, id: _i, ...mutable } = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertClaimDoc(
  uid: string,
  tripId: string,
  claim: ClaimRecord
): Promise<void> {
  const safeId = sanitizeId(tripId, 'bout');
  const path = `users/${uid}/claims/${safeId}`;
  const ref = doc(db, 'users', uid, 'claims', safeId);
  const payload = buildClaimPayload(uid, safeId, claim);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _o, tripId: _t, ...mutable } = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertExpenseDoc(
  uid: string,
  tripId: string,
  receipt: Receipt
): Promise<void> {
  const safeId = sanitizeId(receipt.id, 'rcpt');
  const path = `users/${uid}/expenses/${safeId}`;
  const ref = doc(db, 'users', uid, 'expenses', safeId);
  const payload = buildExpensePayload(uid, tripId, receipt);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _o, id: _i, tripId: _t, ...mutable } = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExpenseDoc(
  uid: string,
  receiptId: string
): Promise<void> {
  const safeId = sanitizeId(receiptId, 'rcpt');
  const path = `users/${uid}/expenses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMessageDoc(
  uid: string,
  tripId: string,
  message: ChatMessage
): Promise<void> {
  const safeId = sanitizeId(message.id, 'msg');
  const path = `users/${uid}/messages/${safeId}`;
  const ref = doc(db, 'users', uid, 'messages', safeId);
  const payload = buildMessagePayload(uid, tripId, message);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const mutable: Record<string, unknown> = {
        text: payload.text,
        updatedAt: serverTimestamp(),
      };
      if (payload.simpleText !== undefined) {
        mutable.simpleText = payload.simpleText;
      }
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTripCascadeFromFirestore(
  uid: string,
  tripId: string
): Promise<void> {
  const safeId = sanitizeId(tripId, 'bout');
  const basePath = `users/${uid}/trips/${safeId}`;
  try {
    const [expSnap, msgSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', uid, 'expenses'),
          where('ownerId', '==', uid)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', uid, 'messages'),
          where('ownerId', '==', uid)
        )
      ),
    ]);

    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'trips', safeId));
    batch.delete(doc(db, 'users', uid, 'claims', safeId));

    expSnap.forEach((d) => {
      if ((d.data() as { tripId?: string }).tripId === safeId) {
        batch.delete(d.ref);
      }
    });
    msgSnap.forEach((d) => {
      if ((d.data() as { tripId?: string }).tripId === safeId) {
        batch.delete(d.ref);
      }
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, basePath);
  }
}

export async function upsertOrderSummaryDoc(
  uid: string,
  order: BookingOrderSummary
): Promise<void> {
  const safeId = sanitizeId(order.id || order.orderId, 'ord');
  const path = `users/${uid}/orders/${safeId}`;
  const ref = doc(db, 'users', uid, 'orders', safeId);
  const payload: Record<string, unknown> = {
    ownerId: uid,
    id: safeId,
    orderId: String(order.orderId || safeId).slice(0, 128),
    provider: order.provider || 'mock',
    mode: order.mode || 'mock',
    flightNumber: String(order.flightNumber || 'XX100').slice(0, 16),
    airline: String(order.airline || 'Airline').slice(0, 120),
    originIata: String(order.originIata || 'LHR').slice(0, 4),
    destinationIata: String(order.destinationIata || 'JFK').slice(0, 4),
    date: String(order.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    departureTime: String(order.departureTime || '09:00').slice(0, 10),
    arrivalTime: String(order.arrivalTime || '11:00').slice(0, 10),
    bookingReference: String(order.bookingReference || 'FC0000').slice(0, 24),
    totalAmount: Math.min(1000000, Math.max(0, Number(order.totalAmount || 0))),
    currency: String(order.currency || 'USD').slice(0, 3),
    status: order.status || 'confirmed',
    isTestOrder: Boolean(order.isTestOrder),
  };
  if (order.tripId) {
    payload.tripId = sanitizeId(order.tripId, 'bout');
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const mutable: Record<string, unknown> = {
        status: payload.status,
        bookingReference: payload.bookingReference,
        totalAmount: payload.totalAmount,
        updatedAt: serverTimestamp(),
      };
      if (payload.tripId !== undefined) {
        mutable.tripId = payload.tripId;
      }
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAllUserTripsAndSubcollections(
  uid: string
): Promise<void> {
  const subcollections = [
    'trips',
    'claims',
    'expenses',
    'messages',
    'orders',
  ] as const;
  for (const colName of subcollections) {
    const path = `users/${uid}/${colName}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'users', uid, colName), where('ownerId', '==', uid))
      );
      if (snap.empty) continue;

      const refs = snap.docs.map((d) => d.ref);
      for (let i = 0; i < refs.length; i += 400) {
        const batch = writeBatch(db);
        refs.slice(i, i + 400).forEach((r) => batch.delete(r));
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function deleteAllUserFirestoreData(uid: string): Promise<void> {
  await deleteAllUserTripsAndSubcollections(uid);
  const userPath = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }
}

export async function migrateGuestStateToFirestore(
  uid: string,
  guestState: FlightClubState
): Promise<void> {
  await updateUserProfileFields(uid, {
    settings: guestState.settings,
    notifications: guestState.notifications,
  });

  for (const bout of guestState.bouts) {
    await upsertTripDoc(uid, bout);
    await upsertClaimDoc(uid, bout.id, bout.claim);
    for (const r of bout.receipts) {
      await upsertExpenseDoc(uid, bout.id, r);
    }
    const msgs = guestState.chatsByBoutId[bout.id] || [];
    for (const m of msgs) {
      if (m.text.trim().length > 0) {
        await upsertMessageDoc(uid, bout.id, m);
      }
    }
  }
}

export interface FirestoreUserSnapshot {
  profile: UserAccountProfile | null;
  trips: Array<Omit<Bout, 'claim' | 'receipts' | 'createdAt' | 'updatedAt'> & {
    createdAt: string;
    updatedAt: string;
  }>;
  claimsByTripId: Record<string, ClaimRecord>;
  expensesByTripId: Record<string, Receipt[]>;
  messagesByTripId: Record<string, ChatMessage[]>;
  orders: BookingOrderSummary[];
}

function timestampToIso(val: unknown): string {
  if (typeof val === 'string') return val;
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function subscribeUserFirestoreData(
  uid: string,
  onSnapshotUpdate: (snapshot: FirestoreUserSnapshot) => void
): Unsubscribe {
  const current: FirestoreUserSnapshot = {
    profile: null,
    trips: [],
    claimsByTripId: {},
    expensesByTripId: {},
    messagesByTripId: {},
    orders: [],
  };

  let initializedFlags = {
    profile: false,
    trips: false,
  };

  const emit = () => {
    if (!initializedFlags.profile && !initializedFlags.trips) return;
    onSnapshotUpdate({
      profile: current.profile,
      trips: [...current.trips],
      claimsByTripId: { ...current.claimsByTripId },
      expensesByTripId: { ...current.expensesByTripId },
      messagesByTripId: { ...current.messagesByTripId },
      orders: [...current.orders],
    });
  };

  const profilePath = `users/${uid}`;
  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      initializedFlags.profile = true;
      if (snap.exists()) {
        const d = snap.data() as Record<string, unknown>;
        current.profile = {
          uid,
          displayName: String(d.displayName || ''),
          email: String(d.email || ''),
          photoURL: typeof d.photoURL === 'string' ? d.photoURL : undefined,
          onboardingCompleted: Boolean(d.onboardingCompleted),
          acceptedTermsAt:
            typeof d.acceptedTermsAt === 'string' ? d.acceptedTermsAt : undefined,
          settings: sanitizeSettings(d.settings as Partial<UserSettings>),
          notifications: sanitizeNotifications(
            d.notifications as ClubNotification[]
          ),
        };
      }
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.GET, profilePath)
  );

  const tripsPath = `users/${uid}/trips`;
  const unsubTrips = onSnapshot(
    query(collection(db, 'users', uid, 'trips'), where('ownerId', '==', uid)),
    (snap) => {
      initializedFlags.trips = true;
      const list = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          ...(raw as unknown as Bout),
          id: String(raw.id || d.id),
          createdAt: timestampToIso(raw.createdAt),
          updatedAt: timestampToIso(raw.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      current.trips = list;
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, tripsPath)
  );

  const claimsPath = `users/${uid}/claims`;
  const unsubClaims = onSnapshot(
    query(collection(db, 'users', uid, 'claims'), where('ownerId', '==', uid)),
    (snap) => {
      const next: Record<string, ClaimRecord> = {};
      snap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const tripId = String(raw.tripId || d.id);
        next[tripId] = {
          status: (raw.status as ClaimRecord['status']) || 'Draft',
          letterSubject: String(raw.letterSubject || ''),
          letterBody: String(raw.letterBody || ''),
          submittedDate: String(raw.submittedDate || ''),
          followUpDeadline: String(raw.followUpDeadline || ''),
          notes: String(raw.notes || ''),
          history: Array.isArray(raw.history)
            ? (raw.history as ClaimRecord['history'])
            : [],
        };
      });
      current.claimsByTripId = next;
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, claimsPath)
  );

  const expensesPath = `users/${uid}/expenses`;
  const unsubExpenses = onSnapshot(
    query(
      collection(db, 'users', uid, 'expenses'),
      where('ownerId', '==', uid)
    ),
    (snap) => {
      const grouped: Record<string, Receipt[]> = {};
      snap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const tripId = String(raw.tripId || '');
        if (!tripId) return;
        const item: Receipt = {
          id: String(raw.id || d.id),
          category: (raw.category as Receipt['category']) || 'Other',
          description: String(raw.description || ''),
          amount: Number(raw.amount || 0),
          currency: String(raw.currency || 'USD'),
          date: String(raw.date || ''),
          ...(typeof raw.photoDataUrl === 'string'
            ? { photoDataUrl: raw.photoDataUrl }
            : {}),
        };
        if (!grouped[tripId]) grouped[tripId] = [];
        grouped[tripId].push(item);
      });
      current.expensesByTripId = grouped;
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, expensesPath)
  );

  const messagesPath = `users/${uid}/messages`;
  const unsubMessages = onSnapshot(
    query(
      collection(db, 'users', uid, 'messages'),
      where('ownerId', '==', uid)
    ),
    (snap) => {
      const grouped: Record<string, ChatMessage[]> = {};
      snap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const tripId = String(raw.tripId || '');
        if (!tripId) return;
        const item: ChatMessage = {
          id: String(raw.id || d.id),
          role: raw.role === 'model' ? 'model' : 'user',
          text: String(raw.text || ''),
          ...(typeof raw.simpleText === 'string'
            ? { simpleText: raw.simpleText }
            : {}),
          createdAt: String(raw.createdAtIso || timestampToIso(raw.createdAt)),
        };
        if (!grouped[tripId]) grouped[tripId] = [];
        grouped[tripId].push(item);
      });
      for (const k of Object.keys(grouped)) {
        grouped[k].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      }
      current.messagesByTripId = grouped;
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, messagesPath)
  );

  const ordersPath = `users/${uid}/orders`;
  const unsubOrders = onSnapshot(
    query(collection(db, 'users', uid, 'orders'), where('ownerId', '==', uid)),
    (snap) => {
      const list: BookingOrderSummary[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: String(raw.id || d.id),
          orderId: String(raw.orderId || raw.id || d.id),
          provider: (raw.provider as BookingOrderSummary['provider']) || 'mock',
          mode: (raw.mode as BookingOrderSummary['mode']) || 'mock',
          flightNumber: String(raw.flightNumber || ''),
          airline: String(raw.airline || ''),
          originIata: String(raw.originIata || ''),
          destinationIata: String(raw.destinationIata || ''),
          date: String(raw.date || ''),
          departureTime: String(raw.departureTime || ''),
          arrivalTime: String(raw.arrivalTime || ''),
          bookingReference: String(raw.bookingReference || ''),
          totalAmount: Number(raw.totalAmount || 0),
          currency: (raw.currency as BookingOrderSummary['currency']) || 'USD',
          status: (raw.status as BookingOrderSummary['status']) || 'confirmed',
          isTestOrder: Boolean(raw.isTestOrder),
          ...(typeof raw.tripId === 'string' ? { tripId: raw.tripId } : {}),
          createdAt: timestampToIso(raw.createdAt),
          updatedAt: timestampToIso(raw.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      current.orders = list;
      emit();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, ordersPath)
  );

  return () => {
    unsubProfile();
    unsubTrips();
    unsubClaims();
    unsubExpenses();
    unsubMessages();
    unsubOrders();
  };
}
