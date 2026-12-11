import { useCallback, useEffect, useRef, useState } from 'react';
import { COPY } from '../lib/copy';
import { formatPlainTimestamp } from '../lib/dateFormat';
import { triggerHaptic } from '../lib/haptics';
import { formatMinutesAsDuration } from '../lib/rulesEngine';
import {
  createSampleBouts,
  fetchLiveFlightStatus,
} from '../services/flightDataProvider';
import {
  deleteAllUserTripsAndSubcollections,
  deleteExpenseDoc,
  deleteTripCascadeFromFirestore,
  subscribeUserFirestoreData,
  updateUserProfileFields,
  upsertClaimDoc,
  upsertExpenseDoc,
  upsertMessageDoc,
  upsertOrderSummaryDoc,
  upsertTripDoc,
} from '../services/firestoreStorageService';
import { placesCache } from '../services/placesCache';
import { DEFAULT_STATE, storageService } from '../services/storageService';
import { BookingOrderSummary, TripBookingSummary } from '../types/booking';
import {
  Airport,
  Bout,
  CabinClass,
  ChatMessage,
  ClubNotification,
  ConnectingFlightInfo,
  DisruptionReason,
  FlightClubState,
  FlightDataMeta,
  FlightStatus,
  UserAccountProfile,
  UserSettings,
} from '../types/flightClub';

const MANUAL_REFRESH_COOLDOWN_MS = 60_000;
const AUTO_POLL_NORMAL_MS = 15 * 60 * 1000; // 15 minutes
const AUTO_POLL_DISRUPTED_MS = 5 * 60 * 1000; // 5 minutes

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

function getScheduledDepartureEpochMs(bout: Bout): number | null {
  if (!bout.date || !bout.scheduledDeparture) return null;
  const iso = `${bout.date}T${bout.scheduledDeparture}:00`;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? null : parsed;
}

function isBoutEligibleForAutoRefresh(bout: Bout, nowMs: number): boolean {
  if (bout.isSample || bout.id.startsWith('bout-sample-')) return false;
  if (bout.flightDataMeta?.rawStatus === 'arrived') return false;
  const depMs = getScheduledDepartureEpochMs(bout);
  if (depMs === null) return false;
  const hoursUntilDep = (depMs - nowMs) / 3600_000;
  // Auto-refresh ONLY for active flights departing within 24h or up to 12h after scheduled departure
  return hoursUntilDep <= 24 && hoursUntilDep >= -12;
}

function buildGuestInitialState(): FlightClubState {
  const loaded = storageService.loadState();
  if (loaded && loaded.bouts.length > 0) return loaded;
  const samples = createSampleBouts();
  const delayedText = formatMinutesAsDuration(samples[1].delayMinutes || 200);
  return {
    ...(loaded ?? DEFAULT_STATE),
    bouts: samples,
    activeBoutId: samples[0].id,
    hasJoinedClub: true,
    notifications: [
      {
        id: `notif-sample-1-${Date.now()}`,
        boutId: samples[0].id,
        title: `${samples[0].flightNumber}: ${COPY.statusLabels.canceled}`,
        message: COPY.banners.canceled,
        severity: 'critical',
        createdAt: new Date().toISOString(),
        read: false,
      },
      {
        id: `notif-sample-2-${Date.now()}`,
        boutId: samples[1].id,
        title: `${samples[1].flightNumber}: ${delayedText} late`,
        message: COPY.banners.delayed(delayedText, COPY.reasonLabels.operational),
        severity: 'warning',
        createdAt: new Date().toISOString(),
        read: false,
      },
    ],
  };
}

export interface ToastOptions {
  undoLabel?: string;
  onUndo?: () => void;
  celebrationTitle?: string;
  celebrationSubtitle?: string;
}

function pickMostRecentTrip(bouts: Bout[]): Bout | null {
  if (bouts.length === 0) return null;
  const sorted = [...bouts].sort((a, b) => {
    const aTime = Date.parse(a.updatedAt || a.createdAt || '') || 0;
    const bTime = Date.parse(b.updatedAt || b.createdAt || '') || 0;
    return bTime - aTime;
  });
  return sorted[0] ?? bouts[0] ?? null;
}

export function useFlightClubStore(options: {
  uid: string | null;
  isGuest: boolean;
  onToast: (msg: string, toastOptions?: ToastOptions) => void;
  onProfileSnapshot?: (profile: UserAccountProfile) => void;
}) {
  const { uid, isGuest, onToast, onProfileSnapshot } = options;

  const [state, setState] = useState<FlightClubState>(() => {
    if (!uid && isGuest) return buildGuestInitialState();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = storageService.loadOfflineLatestTrip();
      if (cached) {
        return {
          ...DEFAULT_STATE,
          bouts: [cached.bout],
          activeBoutId: cached.bout.id,
          hasJoinedClub: true,
        };
      }
    }
    return DEFAULT_STATE;
  });
  const [dataReady, setDataReady] = useState<boolean>(
    () => !uid || (typeof navigator !== 'undefined' && !navigator.onLine)
  );
  const [usingOfflineSnapshot, setUsingOfflineSnapshot] = useState<boolean>(() =>
    Boolean(
      uid &&
        typeof navigator !== 'undefined' &&
        !navigator.onLine &&
        storageService.loadOfflineLatestTrip()
    )
  );
  const [refreshingBoutIds, setRefreshingBoutIds] = useState<Record<string, boolean>>({});
  const [cooldownUntilByBoutId, setCooldownUntilByBoutId] = useState<
    Record<string, number>
  >({});
  const [quotaPausedNotice, setQuotaPausedNotice] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastAutoCheckedRef = useRef<Record<string, number>>({});

  const chatSyncTimersRef = useRef<Record<string, number>>({});
  const onProfileSnapshotRef = useRef(onProfileSnapshot);
  onProfileSnapshotRef.current = onProfileSnapshot;

  // Switch between signed-in Firestore subscription, guest localStorage, and signed-out clean state
  useEffect(() => {
    Object.values(chatSyncTimersRef.current).forEach((id) =>
      window.clearTimeout(id)
    );
    chatSyncTimersRef.current = {};

    if (!uid) {
      setUsingOfflineSnapshot(false);
      if (isGuest) {
        const guestState = buildGuestInitialState();
        setState(guestState);
        storageService.saveState(guestState);
      } else {
        setState(DEFAULT_STATE);
      }
      setDataReady(true);
      return;
    }

    const cachedSnapshot = storageService.loadOfflineLatestTrip();
    const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
    if (offlineNow && cachedSnapshot) {
      setState((prev) => ({
        ...prev,
        bouts: [cachedSnapshot.bout],
        activeBoutId: cachedSnapshot.bout.id,
        hasJoinedClub: true,
      }));
      setUsingOfflineSnapshot(true);
      setDataReady(true);
    } else {
      setDataReady(false);
    }

    const unsub = subscribeUserFirestoreData(uid, (snap) => {
      if (snap.profile && onProfileSnapshotRef.current) {
        onProfileSnapshotRef.current(snap.profile);
      }

      const assembledBouts: Bout[] = snap.trips.map((trip) => {
        const defaultDeadline = new Date(Date.now() + 21 * 86400000)
          .toISOString()
          .slice(0, 10);
        const claim = snap.claimsByTripId[trip.id] ?? {
          status: 'Draft',
          letterSubject: '',
          letterBody: '',
          submittedDate: '',
          followUpDeadline: defaultDeadline,
          notes: '',
          history: [],
        };
        const receipts = snap.expensesByTripId[trip.id] ?? [];
        return {
          ...trip,
          isSample: Boolean(trip.isSample || trip.id.startsWith('bout-sample-')),
          claim,
          receipts,
        };
      });

      const isCurrentlyOffline =
        typeof navigator !== 'undefined' && !navigator.onLine;
      if (assembledBouts.length === 0 && isCurrentlyOffline && cachedSnapshot) {
        setUsingOfflineSnapshot(true);
        setState((prev) => ({
          ...prev,
          bouts: [cachedSnapshot.bout],
          activeBoutId: cachedSnapshot.bout.id,
          hasJoinedClub: true,
          settings: snap.profile?.settings ?? prev.settings,
        }));
        setDataReady(true);
        return;
      }

      setUsingOfflineSnapshot(false);
      setState((prev) => ({
        bouts: assembledBouts,
        activeBoutId: prev.activeBoutId ?? assembledBouts[0]?.id ?? null,
        notifications: snap.profile?.notifications ?? [],
        chatsByBoutId: {
          ...snap.messagesByTripId,
        },
        orders: snap.orders ?? [],
        hasJoinedClub: assembledBouts.length > 0,
        settings: snap.profile?.settings ?? DEFAULT_STATE.settings,
      }));
      setDataReady(true);
    });

    return () => {
      unsub();
    };
  }, [uid, isGuest]);

  // Persist guest changes to localStorage AND cache the most recent trip offline
  useEffect(() => {
    if (!uid && isGuest) {
      storageService.saveState(state);
    }
    if (!usingOfflineSnapshot && state.bouts.length > 0) {
      const latest = pickMostRecentTrip(state.bouts);
      storageService.saveOfflineLatestTrip(latest);
    }
  }, [uid, isGuest, state, usingOfflineSnapshot]);

  const persistNotifications = useCallback(
    (nextNotifications: ClubNotification[]) => {
      if (uid) {
        void updateUserProfileFields(uid, {
          notifications: nextNotifications.slice(0, 40),
        });
      }
    },
    [uid]
  );

  // Monitor active Killing Time return alarms and fire Updates notifications when due
  useEffect(() => {
    if (!uid && !isGuest) return;
    const checkAlarms = () => {
      const now = Date.now();
      const dueBouts = state.bouts.filter(
        (b) =>
          b.returnAlarm &&
          b.returnAlarm.active &&
          !b.returnAlarm.triggered &&
          now >= b.returnAlarm.targetTimestampMs
      );
      if (dueBouts.length === 0) return;

      const newNotifs: ClubNotification[] = [];
      const changedBouts: Bout[] = [];
      const updatedBouts = state.bouts.map((b) => {
        if (
          b.returnAlarm &&
          b.returnAlarm.active &&
          !b.returnAlarm.triggered &&
          now >= b.returnAlarm.targetTimestampMs
        ) {
          newNotifs.push({
            id: `notif-alarm-${b.id}-${now}`,
            boutId: b.id,
            title: COPY.killingTime.safety.alarmTriggeredTitle(b.flightNumber),
            message: COPY.killingTime.safety.alarmTriggeredBody(
              b.returnAlarm.backAtAirportByHHMM,
              b.returnAlarm.airportIata
            ),
            severity: 'critical',
            createdAt: new Date().toISOString(),
            read: false,
          });
          const nextBout: Bout = {
            ...b,
            returnAlarm: {
              ...b.returnAlarm,
              triggered: true,
              active: false,
            },
          };
          changedBouts.push(nextBout);
          return nextBout;
        }
        return b;
      });

      if (newNotifs.length === 0) return;
      const nextNotifs = [...newNotifs, ...state.notifications].slice(0, 40);
      setState((prev) => ({
        ...prev,
        bouts: updatedBouts,
        notifications: nextNotifs,
      }));

      if (uid) {
        changedBouts.forEach((b) => void upsertTripDoc(uid, b));
        persistNotifications(nextNotifs);
      }

      const first = dueBouts[0];
      if (first?.returnAlarm) {
        onToast(
          COPY.killingTime.safety.alarmTriggeredBody(
            first.returnAlarm.backAtAirportByHHMM,
            first.returnAlarm.airportIata
          )
        );
      }
    };

    checkAlarms();
    const timer = window.setInterval(checkAlarms, 10_000);
    return () => window.clearInterval(timer);
  }, [uid, isGuest, state.bouts, state.notifications, persistNotifications, onToast]);

  const pushNotification = useCallback(
    (notif: Omit<ClubNotification, 'id' | 'createdAt' | 'read'>) => {
      const entry: ClubNotification = {
        ...notif,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      const nextNotifs = [entry, ...stateRef.current.notifications].slice(0, 40);
      setState((prev) => ({
        ...prev,
        notifications: nextNotifs,
      }));
      persistNotifications(nextNotifs);
    },
    [persistNotifications]
  );

  const loadSampleDisaster = useCallback((): string => {
    const samples = createSampleBouts();
    const first = samples[0];
    const delayedText = formatMinutesAsDuration(samples[1].delayMinutes || 200);
    const introNotifications: ClubNotification[] = [
      {
        id: `notif-sample-1-${Date.now()}`,
        boutId: samples[0].id,
        title: `${samples[0].flightNumber}: ${COPY.statusLabels.canceled} (Sample)`,
        message: COPY.banners.canceled,
        severity: 'critical',
        createdAt: new Date().toISOString(),
        read: false,
      },
      {
        id: `notif-sample-2-${Date.now()}`,
        boutId: samples[1].id,
        title: `${samples[1].flightNumber}: ${delayedText} late (Sample)`,
        message: COPY.banners.delayed(delayedText, COPY.reasonLabels.operational),
        severity: 'warning',
        createdAt: new Date().toISOString(),
        read: false,
      },
    ];

    const prev = stateRef.current;
    // Keep ALL real (non-sample) user trips intact and replace/prepend sample trips cleanly
    const realUserBouts = prev.bouts.filter(
      (b) => !b.isSample && !b.id.startsWith('bout-sample-')
    );
    const existingSampleIds = new Set(prev.bouts.map((b) => b.id));
    const missingSamples = samples.filter((s) => !existingSampleIds.has(s.id));
    const mergedBouts =
      missingSamples.length > 0
        ? [...realUserBouts, ...missingSamples, ...prev.bouts.filter((b) => b.isSample || b.id.startsWith('bout-sample-'))]
        : [...realUserBouts, ...samples];

    const nextNotifs = [...introNotifications, ...prev.notifications].slice(0, 40);

    setState({
      ...prev,
      bouts: mergedBouts,
      activeBoutId: first.id,
      hasJoinedClub: true,
      notifications: nextNotifs,
    });

    if (uid) {
      const toWrite = missingSamples.length > 0 ? missingSamples : samples;
      void (async () => {
        for (const s of toWrite) {
          await upsertTripDoc(uid, s);
          await upsertClaimDoc(uid, s.id, s.claim);
          for (const r of s.receipts) {
            await upsertExpenseDoc(uid, s.id, r);
          }
        }
        await updateUserProfileFields(uid, { notifications: nextNotifs });
      })();
    }

    onToast('Sample trips loaded alongside your trips.');
    return first.id;
  }, [uid, onToast]);

  const saveBout = useCallback(
    (
      data: {
        airline: string;
        airlineCode: string;
        flightNumber: string;
        date: string;
        scheduledDeparture: string;
        scheduledArrival: string;
        origin: Airport;
        destination: Airport;
        bookingReference: string;
        cabinClass: CabinClass;
        passengers: number;
        passengerName: string;
        passengerEmail: string;
        status?: FlightStatus;
        delayMinutes?: number;
        arrivalDelayMinutes?: number;
        departureDelayMinutes?: number;
        reason?: DisruptionReason;
        newDeparture?: string;
        newArrival?: string;
        missedConnection?: boolean;
        connectingFlight?: ConnectingFlightInfo | null;
        terminal?: string;
        gate?: string;
        flightDataMeta?: FlightDataMeta | null;
        bookingSummary?: TripBookingSummary | null;
        isSample?: boolean;
      },
      editingBoutId?: string
    ): Bout => {
      const now = new Date().toISOString();

      if (editingBoutId) {
        const existing = stateRef.current.bouts.find(
          (b) => b.id === editingBoutId
        );
        if (!existing) {
          throw new Error('Could not find that trip to update.');
        }
        const updatedResult: Bout = {
          ...existing,
          ...data,
          updatedAt: now,
        };
        setState((prev) => ({
          ...prev,
          bouts: prev.bouts.map((b) =>
            b.id === editingBoutId ? updatedResult : b
          ),
        }));
        if (uid) {
          void upsertTripDoc(uid, updatedResult);
        }
        triggerHaptic('success');
        onToast(`Trip ${data.flightNumber} updated.`, {
          undoLabel: 'Undo',
          onUndo: () => {
            triggerHaptic('light');
            setState((prev) => ({
              ...prev,
              bouts: prev.bouts.map((b) =>
                b.id === editingBoutId ? existing : b
              ),
            }));
            if (uid) {
              void upsertTripDoc(uid, existing);
            }
          },
          celebrationTitle: `Trip ${data.flightNumber} updated`,
        });
        return updatedResult;
      }

      const deadline = new Date(Date.now() + 21 * 86400000)
        .toISOString()
        .slice(0, 10);
      const initialStatus = data.status ?? 'on_time';
      const created: Bout = {
        id: `bout-${Date.now()}`,
        isSample: Boolean(data.isSample),
        airline: data.airline,
        airlineCode: data.airlineCode,
        flightNumber: data.flightNumber,
        date: data.date,
        scheduledDeparture: data.scheduledDeparture,
        scheduledArrival: data.scheduledArrival,
        origin: data.origin,
        destination: data.destination,
        bookingReference: data.bookingReference,
        cabinClass: data.cabinClass,
        passengers: data.passengers,
        passengerName: data.passengerName,
        passengerEmail: data.passengerEmail,
        status: initialStatus,
        delayMinutes: data.delayMinutes ?? 0,
        arrivalDelayMinutes: data.arrivalDelayMinutes,
        departureDelayMinutes: data.departureDelayMinutes,
        reason: data.reason ?? 'unknown',
        newDeparture: data.newDeparture ?? data.scheduledDeparture,
        newArrival: data.newArrival ?? data.scheduledArrival,
        missedConnection: Boolean(data.missedConnection),
        connectingFlight: data.connectingFlight ?? null,
        terminal: data.terminal ?? '',
        gate: data.gate || 'To be announced',
        flightDataMeta: data.flightDataMeta ?? null,
        bookingSummary: data.bookingSummary ?? null,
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
      };

      setState((prev) => ({
        ...prev,
        bouts: [created, ...prev.bouts],
        activeBoutId: created.id,
        hasJoinedClub: true,
      }));

      if (uid) {
        void (async () => {
          await upsertTripDoc(uid, created);
          await upsertClaimDoc(uid, created.id, created.claim);
        })();
      }

      pushNotification({
        boutId: created.id,
        title: `${created.flightNumber}: ${COPY.statusLabels[created.status]}`,
        message:
          created.status === 'on_time'
            ? COPY.banners.onTime
            : created.status === 'canceled'
              ? COPY.banners.canceled
              : COPY.banners.delayed(
                  formatMinutesAsDuration(created.delayMinutes),
                  COPY.reasonLabels[created.reason]
                ),
        severity: created.status === 'on_time' ? 'info' : 'warning',
      });
      triggerHaptic('success');
      onToast(
        `Trip ${created.flightNumber} added. ${
          created.status === 'on_time'
            ? COPY.banners.onTime
            : `Status: ${COPY.statusLabels[created.status]}.`
        }`,
        {
          undoLabel: 'Undo',
          onUndo: () => {
            triggerHaptic('light');
            setState((prev) => ({
              ...prev,
              bouts: prev.bouts.filter((b) => b.id !== created.id),
            }));
            if (uid) {
              void deleteTripCascadeFromFirestore(uid, created.id);
            }
          },
          celebrationTitle: `Trip ${created.flightNumber} saved!`,
          celebrationSubtitle: 'We saved your trip details for quick access.',
        }
      );
      return created;
    },
    [uid, onToast, pushNotification]
  );

  const deleteBout = useCallback(
    (boutId: string) => {
      const removedBout = stateRef.current.bouts.find((b) => b.id === boutId);
      const removedChats = stateRef.current.chatsByBoutId[boutId] || [];

      setState((prev) => {
        const nextChats = { ...prev.chatsByBoutId };
        delete nextChats[boutId];
        return {
          ...prev,
          bouts: prev.bouts.filter((b) => b.id !== boutId),
          chatsByBoutId: nextChats,
        };
      });
      if (uid) {
        void deleteTripCascadeFromFirestore(uid, boutId);
      }
      triggerHaptic('medium');
      onToast('Trip removed.', {
        undoLabel: removedBout ? 'Undo' : undefined,
        onUndo: removedBout
          ? () => {
              triggerHaptic('light');
              setState((prev) => ({
                ...prev,
                bouts: [removedBout, ...prev.bouts.filter((b) => b.id !== boutId)],
                chatsByBoutId: {
                  ...prev.chatsByBoutId,
                  [boutId]: removedChats,
                },
              }));
              if (uid) {
                void (async () => {
                  await upsertTripDoc(uid, removedBout);
                  await upsertClaimDoc(uid, removedBout.id, removedBout.claim);
                  for (const r of removedBout.receipts) {
                    await upsertExpenseDoc(uid, removedBout.id, r);
                  }
                  for (const msg of removedChats) {
                    if (msg.text.trim().length > 0) {
                      await upsertMessageDoc(uid, removedBout.id, msg);
                    }
                  }
                })();
              }
            }
          : undefined,
      });
    },
    [uid, onToast]
  );

  const updateBout = useCallback(
    (
      updated: Bout,
      toastMsg?: string,
      toastOpts?: {
        undoLabel?: string;
        celebrationTitle?: string;
        celebrationSubtitle?: string;
      }
    ) => {
      const previous = stateRef.current.bouts.find((b) => b.id === updated.id);
      let nextNotifs = stateRef.current.notifications;
      if (previous && previous.claim.status !== updated.claim.status) {
        const dispatch: ClubNotification = {
          id: `notif-claim-${Date.now()}`,
          boutId: updated.id,
          title: `${updated.flightNumber} airline request: ${COPY.claim.statusLabels[updated.claim.status]}`,
          message: COPY.claim.statusMessages[updated.claim.status],
          severity:
            updated.claim.status === 'Paid'
              ? 'success'
              : updated.claim.status === 'Rejected'
                ? 'critical'
                : 'info',
          createdAt: new Date().toISOString(),
          read: false,
        };
        nextNotifs = [dispatch, ...nextNotifs].slice(0, 40);
      }

      setState((prev) => ({
        ...prev,
        bouts: prev.bouts.map((b) => (b.id === updated.id ? updated : b)),
        notifications: nextNotifs,
      }));

      const syncBoutToFirestore = async (targetBout: Bout, compareFrom?: Bout) => {
        if (!uid) return;
        await upsertTripDoc(uid, targetBout);

        if (
          !compareFrom ||
          JSON.stringify(compareFrom.claim) !== JSON.stringify(targetBout.claim)
        ) {
          await upsertClaimDoc(uid, targetBout.id, targetBout.claim);
        }

        const prevReceipts = compareFrom?.receipts || [];
        const prevIds = new Set(prevReceipts.map((r) => r.id));
        const nextIds = new Set(targetBout.receipts.map((r) => r.id));

        for (const r of targetBout.receipts) {
          const old = prevReceipts.find((p) => p.id === r.id);
          if (!old || JSON.stringify(old) !== JSON.stringify(r)) {
            await upsertExpenseDoc(uid, targetBout.id, r);
          }
        }
        for (const prevId of prevIds) {
          if (!nextIds.has(prevId)) {
            await deleteExpenseDoc(uid, prevId);
          }
        }
      };

      if (uid) {
        void (async () => {
          await syncBoutToFirestore(updated, previous);
          if (nextNotifs !== stateRef.current.notifications) {
            await updateUserProfileFields(uid, { notifications: nextNotifs });
          }
        })();
      }

      if (toastMsg || toastOpts?.celebrationTitle) {
        if (toastOpts?.celebrationTitle) {
          triggerHaptic('success');
        } else {
          triggerHaptic('light');
        }
        onToast(toastMsg || toastOpts?.celebrationTitle || 'Changes saved.', {
          undoLabel: previous && toastOpts?.undoLabel ? toastOpts.undoLabel : undefined,
          onUndo:
            previous && toastOpts?.undoLabel
              ? () => {
                  triggerHaptic('light');
                  setState((prev) => ({
                    ...prev,
                    bouts: prev.bouts.map((b) =>
                      b.id === previous.id ? previous : b
                    ),
                  }));
                  void syncBoutToFirestore(previous, updated);
                }
              : undefined,
          celebrationTitle: toastOpts?.celebrationTitle,
          celebrationSubtitle: toastOpts?.celebrationSubtitle,
        });
      }
    },
    [uid, onToast]
  );

  const refreshBoutFlightStatus = useCallback(
    async (
      boutId: string,
      opts?: { manual?: boolean }
    ): Promise<boolean> => {
      const target = stateRef.current.bouts.find((b) => b.id === boutId);
      if (!target) return false;

      if (opts?.manual) {
        const until = cooldownUntilByBoutId[boutId] || 0;
        if (Date.now() < until) {
          const secs = Math.ceil((until - Date.now()) / 1000);
          onToast(`Please wait ${secs} seconds before checking again.`);
          return false;
        }
        setCooldownUntilByBoutId((prev) => ({
          ...prev,
          [boutId]: Date.now() + MANUAL_REFRESH_COOLDOWN_MS,
        }));
      }

      setRefreshingBoutIds((prev) => ({ ...prev, [boutId]: true }));
      lastAutoCheckedRef.current[boutId] = Date.now();

      try {
        const { status: live, quotaExceeded } = await fetchLiveFlightStatus({
          flightNumber: target.flightNumber,
          date: target.date,
          originIata: target.origin.iata,
          destinationIata: target.destination.iata,
          connectingFlight: target.connectingFlight,
          isSample: Boolean(target.isSample),
        });

        if (quotaExceeded) {
          const timeText = formatPlainTimestamp(live.lastUpdated);
          setQuotaPausedNotice(COPY.dataSources.quotaPausedBanner(timeText));
        } else {
          setQuotaPausedNotice(null);
        }

        const statusWorsened =
          (target.status === 'on_time' && live.uiStatus !== 'on_time') ||
          live.uiStatus === 'canceled' && target.status !== 'canceled' ||
          live.uiStatus === 'diverted' && target.status !== 'diverted' ||
          live.delayMinutes - target.delayMinutes >= 15;
        const gateOrTerminalChanged =
          (live.gate && live.gate !== target.gate && target.gate !== 'To be announced') ||
          (live.terminal && live.terminal !== target.terminal && Boolean(target.terminal));

        const updated: Bout = {
          ...target,
          airline: live.airline || target.airline,
          airlineCode: live.airlineCode || target.airlineCode,
          flightNumber: live.flightNumber || target.flightNumber,
          scheduledDeparture: live.scheduledDeparture || target.scheduledDeparture,
          scheduledArrival: live.scheduledArrival || target.scheduledArrival,
          status: live.uiStatus,
          delayMinutes: live.delayMinutes,
          arrivalDelayMinutes: live.arrivalDelayMinutes ?? undefined,
          departureDelayMinutes: live.departureDelayMinutes ?? undefined,
          reason: live.reason !== 'unknown' ? live.reason : target.reason,
          newDeparture: live.newDeparture || target.newDeparture,
          newArrival: live.newArrival || target.newArrival,
          missedConnection: live.missedConnection || Boolean(target.missedConnection),
          terminal: live.terminal || target.terminal,
          gate: live.gate || target.gate,
          flightDataMeta: live.meta,
          updatedAt: live.lastUpdated,
        };

        if (statusWorsened || gateOrTerminalChanged) {
          pushNotification({
            boutId: updated.id,
            title: `${updated.flightNumber}: ${COPY.statusLabels[updated.status]}`,
            message: statusWorsened
              ? updated.status === 'canceled'
                ? COPY.banners.canceled
                : COPY.banners.delayed(
                    formatMinutesAsDuration(updated.delayMinutes),
                    COPY.reasonLabels[updated.reason]
                  )
              : `Gate or terminal update: ${updated.terminal ? `Terminal ${updated.terminal} ` : ''}${updated.gate ? `Gate ${updated.gate}` : ''}`.trim(),
            severity:
              updated.status === 'canceled' || updated.status === 'diverted'
                ? 'critical'
                : 'warning',
          });
        }

        updateBout(
          updated,
          opts?.manual
            ? quotaExceeded
              ? 'Live updates paused; showing last known flight details.'
              : `${updated.flightNumber} updated (${COPY.statusLabels[updated.status]}).`
            : undefined
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not refresh flight status.';
        if (/limit|quota|paused|429/i.test(msg)) {
          const fallbackTime = formatPlainTimestamp(
            target.flightDataMeta?.lastCheckedAt || target.updatedAt
          );
          setQuotaPausedNotice(COPY.dataSources.quotaPausedBanner(fallbackTime));
        }
        if (opts?.manual) {
          onToast(msg);
        }
        return false;
      } finally {
        setRefreshingBoutIds((prev) => ({ ...prev, [boutId]: false }));
      }
    },
    [cooldownUntilByBoutId, onToast, pushNotification, updateBout]
  );

  // Careful background polling ONLY while app is open, ONLY for real trips departing within 24h
  useEffect(() => {
    if (!uid && !isGuest) return;

    const runAutoChecks = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      const nowMs = Date.now();
      for (const bout of stateRef.current.bouts) {
        if (!isBoutEligibleForAutoRefresh(bout, nowMs)) continue;
        const depMs = getScheduledDepartureEpochMs(bout);
        if (depMs === null) continue;
        const hoursUntilDep = (depMs - nowMs) / 3600_000;
        const hasProblem = bout.status !== 'on_time' || Boolean(bout.missedConnection);
        // Only auto-poll inside 6 hours before departure unless a problem is already detected
        if (!hasProblem && hoursUntilDep > 6) continue;

        const requiredGapMs = hasProblem
          ? AUTO_POLL_DISRUPTED_MS
          : AUTO_POLL_NORMAL_MS;
        const lastCheck = Math.max(
          lastAutoCheckedRef.current[bout.id] || 0,
          bout.flightDataMeta?.lastCheckedAt
            ? Date.parse(bout.flightDataMeta.lastCheckedAt) || 0
            : 0
        );
        if (nowMs - lastCheck >= requiredGapMs) {
          void refreshBoutFlightStatus(bout.id, { manual: false });
          break; // Stagger to at most 1 trip per tick to defend API quota
        }
      }
    };

    const timer = window.setInterval(runAutoChecks, 60_000);
    return () => window.clearInterval(timer);
  }, [uid, isGuest, refreshBoutFlightStatus]);

  const summonOpponent = useCallback(
    (
      bout: Bout,
      preset: {
        status: FlightStatus;
        delayMinutes: number;
        reason: DisruptionReason;
        missedConnection?: boolean;
        label: string;
      }
    ) => {
      const newDep =
        preset.delayMinutes > 0
          ? addMinutesToTime(bout.scheduledDeparture, preset.delayMinutes)
          : bout.scheduledDeparture;
      const newArr =
        preset.delayMinutes > 0
          ? addMinutesToTime(bout.scheduledArrival, preset.delayMinutes)
          : bout.scheduledArrival;

      const updated: Bout = {
        ...bout,
        status: preset.status,
        delayMinutes: preset.delayMinutes,
        arrivalDelayMinutes: preset.delayMinutes,
        departureDelayMinutes: preset.delayMinutes,
        reason: preset.reason,
        missedConnection: Boolean(preset.missedConnection),
        newDeparture: newDep,
        newArrival: newArr,
        gamePlan: null,
        killingTimePlan: null,
        flightDataMeta: {
          dataSource: 'sample',
          providerName: 'Sample Problem Simulation',
          lastCheckedAt: new Date().toISOString(),
          rawStatus:
            preset.status === 'canceled'
              ? 'canceled'
              : preset.status === 'diverted'
                ? 'diverted'
                : preset.status === 'delayed'
                  ? 'delayed'
                  : 'scheduled',
          delayBasis: preset.delayMinutes > 0 ? 'arrival' : 'none',
          arrivalDelayMinutes: preset.delayMinutes,
          departureDelayMinutes: preset.delayMinutes,
          terminal: bout.terminal,
        },
        updatedAt: new Date().toISOString(),
      };

      const msg =
        preset.status === 'on_time'
          ? COPY.banners.onTime
          : preset.status === 'canceled'
            ? COPY.banners.canceled
            : preset.missedConnection
              ? COPY.banners.missedConnection
              : COPY.banners.delayed(
                  formatMinutesAsDuration(preset.delayMinutes),
                  COPY.reasonLabels[preset.reason]
                );

      pushNotification({
        boutId: bout.id,
        title: `${bout.flightNumber}: ${preset.label}`,
        message: msg,
        severity:
          preset.status === 'on_time'
            ? 'success'
            : preset.status === 'canceled'
              ? 'critical'
              : 'warning',
      });

      updateBout(updated, msg);
    },
    [pushNotification, updateBout]
  );

  const updateChatMessages = useCallback(
    (boutId: string, messages: ChatMessage[]) => {
      setState((prev) => ({
        ...prev,
        chatsByBoutId: {
          ...prev.chatsByBoutId,
          [boutId]: messages,
        },
      }));

      if (!uid) return;
      if (chatSyncTimersRef.current[boutId]) {
        window.clearTimeout(chatSyncTimersRef.current[boutId]);
      }
      chatSyncTimersRef.current[boutId] = window.setTimeout(() => {
        void (async () => {
          for (const msg of messages) {
            if (msg.text.trim().length > 0) {
              await upsertMessageDoc(uid, boutId, msg);
            }
          }
        })();
      }, 450);
    },
    [uid]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      const nextNotifs = stateRef.current.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      );
      setState((prev) => ({
        ...prev,
        notifications: nextNotifs,
      }));
      persistNotifications(nextNotifs);
    },
    [persistNotifications]
  );

  const markAllNotificationsRead = useCallback(() => {
    const nextNotifs = stateRef.current.notifications.map((n) => ({
      ...n,
      read: true,
    }));
    setState((prev) => ({
      ...prev,
      notifications: nextNotifs,
    }));
    persistNotifications(nextNotifs);
  }, [persistNotifications]);

  const updateSettings = useCallback(
    (settings: UserSettings) => {
      const prevSettings = stateRef.current.settings;
      setState((prev) => ({ ...prev, settings }));
      if (uid) {
        void updateUserProfileFields(uid, { settings });
      }
      triggerHaptic('light');
      onToast('Settings saved.', {
        undoLabel: 'Undo',
        onUndo: () => {
          setState((prev) => ({ ...prev, settings: prevSettings }));
          if (uid) {
            void updateUserProfileFields(uid, { settings: prevSettings });
          }
        },
      });
    },
    [uid, onToast]
  );

  const clearAllData = useCallback(() => {
    const previousState = stateRef.current;
    placesCache.clearAll();
    storageService.clearOfflineLatestTrip();
    if (uid) {
      setState((prev) => ({
        ...DEFAULT_STATE,
        settings: prev.settings,
      }));
      void (async () => {
        await deleteAllUserTripsAndSubcollections(uid);
        await updateUserProfileFields(uid, { notifications: [] });
      })();
    } else {
      storageService.clearState();
      setState(DEFAULT_STATE);
    }
    triggerHaptic('medium');
    onToast(COPY.settings.clearSuccess, {
      undoLabel: previousState.bouts.length > 0 ? 'Undo' : undefined,
      onUndo:
        previousState.bouts.length > 0
          ? () => {
              triggerHaptic('light');
              setState(previousState);
              if (uid) {
                void (async () => {
                  for (const b of previousState.bouts) {
                    await upsertTripDoc(uid, b);
                    await upsertClaimDoc(uid, b.id, b.claim);
                    for (const r of b.receipts) {
                      await upsertExpenseDoc(uid, b.id, r);
                    }
                    for (const m of previousState.chatsByBoutId[b.id] || []) {
                      if (m.text.trim().length > 0) {
                        await upsertMessageDoc(uid, b.id, m);
                      }
                    }
                  }
                  await updateUserProfileFields(uid, {
                    notifications: previousState.notifications,
                  });
                })();
              }
            }
          : undefined,
    });
  }, [uid, onToast]);

  const saveOrderSummary = useCallback(
    (order: BookingOrderSummary) => {
      setState((prev) => ({
        ...prev,
        orders: [
          order,
          ...(prev.orders || []).filter((o) => o.orderId !== order.orderId),
        ].slice(0, 50),
      }));
      // Save order summaries to Firestore ONLY for signed-in accounts;
      // guests stay on device-local temporary storage only.
      if (uid && !isGuest) {
        void upsertOrderSummaryDoc(uid, order);
      }
    },
    [uid, isGuest]
  );

  return {
    state,
    dataReady,
    usingOfflineSnapshot,
    refreshingBoutIds,
    cooldownUntilByBoutId,
    quotaPausedNotice,
    loadSampleDisaster,
    saveBout,
    deleteBout,
    updateBout,
    refreshBoutFlightStatus,
    summonOpponent,
    updateChatMessages,
    markNotificationRead,
    markAllNotificationsRead,
    updateSettings,
    saveOrderSummary,
    clearAllData,
  };
}
