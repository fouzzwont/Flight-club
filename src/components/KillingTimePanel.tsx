import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Bell,
  BellOff,
  BookmarkCheck,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  Info,
  LayoutGrid,
  Layers,
  List,
  Map as MapIcon,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Train,
  WifiOff,
  Zap,
} from 'lucide-react';
import { getAirportPracticalGuide } from '../lib/airportPracticalInfo';
import { COPY } from '../lib/copy';
import {
  formatAirportLocalTime,
  formatPlainDuration,
  formatPlainTime,
} from '../lib/dateFormat';
import {
  buildItineraryStops,
  buildTwoHourShortcutPlan,
  computeDeadTimeMinutes,
  computeUsableWindow,
  getAirportOnlyIdeas,
  getDefaultStuckAirport,
  getPlaceOpenStatus,
  getTimeOfDaySegment,
  isBoutInternational,
  parseHHMMToMinutes,
} from '../lib/killingTimeCalculator';
import { buildSharedPlanUrl } from '../lib/sharedPlanCodec';
import { generateKillingTimeDescriptionsApi } from '../services/aiService';
import {
  isPlanSavedOffline,
  loadOfflinePlan,
  savePlanOffline,
} from '../services/offlineItineraryService';
import { loadPlacesForAirport } from '../services/placesProvider';
import {
  Airport,
  Bout,
  BudgetMaxLevel,
  ItineraryStop,
  KillingTimeFilter,
  KillingTimePlan,
  KillingTimeTier,
  MoodEnergyOption,
  OpenStatusCode,
  PlaceCandidate,
  ReturnAlarm,
  TimeOfDaySegment,
  TravelEstimate,
  TripPhotoDiaryEntry,
} from '../types/flightClub';
import { AirportSelect } from './AirportSelect';
import { GeraldMascot } from './GeraldMascot';
import { KillingTimeMapView } from './KillingTimeMapView';
import { PlacePhotoHero, PlacePhotoModal } from './PlacePhotoGallery';
import { ReadAloudButton } from './ReadAloudButton';
import { PlacesListSkeleton } from './SkeletonCards';
import { StopDetailModal } from './StopDetailModal';

interface KillingTimePanelProps {
  bout: Bout;
  onUpdateBout: (updated: Bout, toastMsg?: string) => void;
  onNotifyToast: (msg: string) => void;
}

const COMFORT_FILTERS: Array<{ id: KillingTimeFilter; label: string }> = [
  { id: 'low-walking', label: 'Low walking' },
  { id: 'seating-available', label: 'Seating available' },
  { id: 'step-free-access', label: 'Step-free access' },
  { id: 'restrooms-nearby', label: 'Restrooms nearby' },
  { id: 'family-friendly', label: 'Family-friendly' },
];

const DIETARY_FILTERS: Array<{ id: KillingTimeFilter; label: string }> = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'jain', label: 'Jain' },
  { id: 'halal', label: 'Halal' },
  { id: 'mild-spice', label: 'Mild spice' },
];

const MOOD_OPTIONS: Array<{ id: MoodEnergyOption; label: string }> = [
  { id: 'tired', label: 'Tired' },
  { id: 'hungry', label: 'Hungry' },
  { id: 'curious', label: 'Curious' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'with_kids', label: 'With kids' },
];

const BUDGET_LABELS: Record<BudgetMaxLevel, string> = {
  0: 'Free only',
  1: '$ Inexpensive',
  2: '$$ Moderate',
  3: '$$$ Any budget',
};

const SEGMENT_LABELS: Record<TimeOfDaySegment, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
};

function computeTargetTimestampMs(
  boutDate: string,
  backAtAirportByHHMM: string,
  usableMinutes: number
): number {
  const mins = parseHHMMToMinutes(backAtAirportByHHMM);
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  const candidate = new Date(`${boutDate}T00:00:00`);
  candidate.setHours(hh, mm, 0, 0);
  if (!Number.isNaN(candidate.getTime()) && candidate.getTime() > Date.now() + 60_000) {
    return candidate.getTime();
  }
  return Date.now() + Math.max(15, usableMinutes) * 60_000;
}

function formatMinuteCountdown(targetMs: number, nowMs: number): {
  hours: number;
  minutes: number;
  totalRemainingMinutes: number;
  label: string;
} {
  const diffMin = Math.max(0, Math.ceil((targetMs - nowMs) / 60_000));
  const hours = Math.floor(diffMin / 60);
  const minutes = diffMin % 60;
  const label =
    hours > 0 ? `${hours}h ${minutes.toString().padStart(2, '0')}m` : `${minutes}m`;
  return { hours, minutes, totalRemainingMinutes: diffMin, label };
}

function renderOpenStatusBadge(status: { code: OpenStatusCode; label: string }) {
  const style =
    status.code === 'open_now'
      ? {
          bg: 'var(--fc-success-bg)',
          border: 'var(--fc-success-border)',
          color: 'var(--fc-success)',
          Icon: CheckCircle2,
        }
      : status.code === 'closing_soon'
        ? {
            bg: 'var(--fc-warning-bg)',
            border: 'var(--fc-warning-border)',
            color: 'var(--fc-warning)',
            Icon: Clock,
          }
        : status.code === 'closed'
          ? {
              bg: 'var(--fc-danger-bg)',
              border: 'var(--fc-danger-border)',
              color: 'var(--fc-danger)',
              Icon: AlertCircle,
            }
          : {
              bg: 'var(--fc-surface-alt)',
              border: 'var(--fc-border)',
              color: 'var(--fc-muted)',
              Icon: Clock,
            };

  const Icon = style.Icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold shrink-0"
      style={{
        backgroundColor: style.bg,
        borderColor: style.border,
        color: style.color,
      }}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{status.label}</span>
    </span>
  );
}

export const KillingTimePanel: React.FC<KillingTimePanelProps> = ({
  bout,
  onUpdateBout,
  onNotifyToast,
}) => {
  const savedPlan = bout.killingTimePlan ?? null;
  const deadInfo = useMemo(() => computeDeadTimeMinutes(bout), [bout]);
  const defaultAirport = useMemo(
    () => savedPlan?.airport ?? getDefaultStuckAirport(bout),
    [bout, savedPlan?.airport]
  );
  const defaultIntl = useMemo(
    () =>
      savedPlan?.config.isInternational ??
      isBoutInternational(bout.origin, bout.destination),
    [bout.origin, bout.destination, savedPlan?.config.isInternational]
  );

  const [stuckAirport, setStuckAirport] = useState<Airport>(defaultAirport);
  const [isInternational, setIsInternational] = useState<boolean>(defaultIntl);
  const [exitMinutes, setExitMinutes] = useState<number>(
    savedPlan?.config.exitMinutes ?? 45
  );
  const [reEntryMinutes, setReEntryMinutes] = useState<number>(
    savedPlan?.config.reEntryMinutes ?? 45
  );
  const [checkInSecurityMinutes, setCheckInSecurityMinutes] = useState<number>(
    savedPlan?.config.checkInSecurityMinutes ?? (defaultIntl ? 150 : 90)
  );
  const [filters, setFilters] = useState<KillingTimeFilter[]>(
    savedPlan?.filters ?? []
  );
  const [mood, setMood] = useState<MoodEnergyOption | null>(
    savedPlan?.mood ?? null
  );
  const [budgetMaxLevel, setBudgetMaxLevel] = useState<BudgetMaxLevel>(
    savedPlan?.budgetMaxLevel ?? 3
  );
  const [tierOverride, setTierOverride] = useState<KillingTimeTier | null>(
    savedPlan?.tier ?? null
  );
  const [twoHourShortcutOpen, setTwoHourShortcutOpen] = useState<boolean>(
    savedPlan?.twoHourShortcut ?? false
  );
  const [excludedPlaceIds, setExcludedPlaceIds] = useState<string[]>(
    savedPlan?.excludedPlaceIds ?? []
  );
  const [stopRatings, setStopRatings] = useState<Record<string, 'up' | 'down'>>(
    savedPlan?.stopRatings ?? {}
  );
  const [photoDiary, setPhotoDiary] = useState<
    Record<string, TripPhotoDiaryEntry>
  >(savedPlan?.photoDiary ?? {});
  const [visaAcknowledged, setVisaAcknowledged] = useState<boolean>(
    savedPlan?.visaAcknowledged ?? false
  );
  const [viewMode, setViewMode] = useState<'deck' | 'grid' | 'map'>('deck');
  const [activeCardIndex, setActiveCardIndex] = useState<number>(0);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [detailModalStopId, setDetailModalStopId] = useState<string | null>(null);
  const [includedMap, setIncludedMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (savedPlan?.stops) {
      for (const s of savedPlan.stops) {
        initial[s.place.id] = s.includedInCustomPlan;
      }
    }
    return initial;
  });

  // Offline & Share state
  const [savedOfflineAt, setSavedOfflineAt] = useState<string | null>(() => {
    if (savedPlan?.savedOfflineAt) return savedPlan.savedOfflineAt;
    const offline = loadOfflinePlan(bout.id);
    return offline?.savedAt ?? null;
  });
  const [savingOffline, setSavingOffline] = useState(false);
  const [lastSharedUrl, setLastSharedUrl] = useState<string | null>(null);

  // Places & routes state
  const [places, setPlaces] = useState<PlaceCandidate[]>([]);
  const [travelMatrix, setTravelMatrix] = useState<TravelEstimate[]>([]);
  const [dataSource, setDataSource] = useState<'google' | 'mock'>(
    savedPlan?.source ?? 'mock'
  );
  const [isLoadingPlaces, setIsLoadingPlaces] = useState<boolean>(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState<boolean>(false);

  // AI enrichment state
  const [isPolishingAi, setIsPolishingAi] = useState<boolean>(false);
  const [aiDescriptions, setAiDescriptions] = useState<
    Record<string, { description: string; highlight: string }>
  >({});
  const [orderRationale, setOrderRationale] = useState<string>(
    savedPlan?.orderRationale ?? ''
  );

  // Gallery lightbox state
  const [galleryState, setGalleryState] = useState<{
    placeName: string;
    photos: PlaceCandidate['photos'];
    initialIndex: number;
  } | null>(null);

  // Touch swipe tracker for swipeable stop cards
  const swipeStartX = useRef<number | null>(null);

  // Live countdown clock updating every minute
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  // Sync airport & persisted plan preferences when switching trips
  useEffect(() => {
    const nextPlan = bout.killingTimePlan ?? null;
    const nextAirport = nextPlan?.airport ?? getDefaultStuckAirport(bout);
    const nextIntl =
      nextPlan?.config.isInternational ??
      isBoutInternational(bout.origin, bout.destination);
    setStuckAirport(nextAirport);
    setIsInternational(nextIntl);
    setCheckInSecurityMinutes(
      nextPlan?.config.checkInSecurityMinutes ?? (nextIntl ? 150 : 90)
    );
    setFilters(nextPlan?.filters ?? []);
    setMood(nextPlan?.mood ?? null);
    setBudgetMaxLevel(nextPlan?.budgetMaxLevel ?? 3);
    setExcludedPlaceIds(nextPlan?.excludedPlaceIds ?? []);
    setStopRatings(nextPlan?.stopRatings ?? {});
    setPhotoDiary(nextPlan?.photoDiary ?? {});
    setVisaAcknowledged(nextPlan?.visaAcknowledged ?? false);
    const offline = loadOfflinePlan(bout.id);
    setSavedOfflineAt(nextPlan?.savedOfflineAt ?? offline?.savedAt ?? null);
    setActiveCardIndex(0);
    setLastSharedUrl(null);
  }, [bout.id]);

  const windowConfig = useMemo(
    () => ({
      airportIata: stuckAirport.iata,
      deadTimeMinutes: deadInfo.deadTimeMinutes,
      currentTimeHHMM: deadInfo.currentTimeHHMM,
      departureTimeHHMM: deadInfo.departureTimeHHMM,
      isInternational,
      exitMinutes,
      reEntryMinutes,
      checkInSecurityMinutes,
      overnight: deadInfo.overnight,
    }),
    [
      stuckAirport.iata,
      deadInfo,
      isInternational,
      exitMinutes,
      reEntryMinutes,
      checkInSecurityMinutes,
    ]
  );

  const usableWindow = useMemo(
    () => computeUsableWindow(windowConfig),
    [windowConfig]
  );

  const activeTier: KillingTimeTier =
    tierOverride ?? usableWindow.recommendedTier;

  const fetchPlaces = useCallback(
    async (forceRefresh = false) => {
      if (!usableWindow.deadTimeQualified) return;
      setIsLoadingPlaces(true);
      setPlacesError(null);
      try {
        const res = await loadPlacesForAirport({
          airport: stuckAirport,
          filters,
          forceRefresh,
        });
        setPlaces(res.places);
        setTravelMatrix(res.travelMatrix);
        setDataSource(res.source);
        setFromCache(res.fromCache);
      } catch (err) {
        const offline = loadOfflinePlan(bout.id);
        if (offline && offline.plan.stops.length > 0) {
          setPlaces(offline.plan.stops.map((s) => s.place));
          setPlacesError(
            'No internet connection. Showing your saved offline plan.'
          );
        } else {
          setPlacesError(
            err instanceof Error ? err.message : COPY.errors.generic
          );
        }
      } finally {
        setIsLoadingPlaces(false);
      }
    },
    [stuckAirport, usableWindow.deadTimeQualified, bout.id]
  );

  useEffect(() => {
    fetchPlaces(false);
  }, [fetchPlaces]);

  const dayOfWeek = useMemo(() => {
    const d = new Date(`${bout.date}T12:00:00`);
    return Number.isNaN(d.getTime()) ? new Date().getDay() : d.getDay();
  }, [bout.date]);

  const computedPlan = useMemo(() => {
    return buildItineraryStops({
      airport: stuckAirport,
      places,
      travelMatrix,
      window: usableWindow,
      tier: activeTier,
      filters,
      dayOfWeek,
      currentTimeHHMM: windowConfig.currentTimeHHMM,
      exitMinutes: windowConfig.exitMinutes,
      mood,
      budgetMaxLevel,
      excludedPlaceIds,
    });
  }, [
    stuckAirport,
    places,
    travelMatrix,
    usableWindow,
    activeTier,
    filters,
    dayOfWeek,
    windowConfig.currentTimeHHMM,
    windowConfig.exitMinutes,
    mood,
    budgetMaxLevel,
    excludedPlaceIds,
  ]);

  const twoHourShortcut = useMemo(() => {
    return buildTwoHourShortcutPlan({
      airport: stuckAirport,
      places,
      travelMatrix,
      window: usableWindow,
      dayOfWeek,
      currentTimeHHMM: windowConfig.currentTimeHHMM,
      exitMinutes: windowConfig.exitMinutes,
      budgetMaxLevel,
    });
  }, [
    stuckAirport,
    places,
    travelMatrix,
    usableWindow,
    dayOfWeek,
    windowConfig.currentTimeHHMM,
    windowConfig.exitMinutes,
    budgetMaxLevel,
  ]);

  const stops: ItineraryStop[] = useMemo(() => {
    return computedPlan.stops.map((s) => {
      const enriched = aiDescriptions[s.place.id];
      const included =
        includedMap[s.place.id] !== undefined
          ? includedMap[s.place.id]
          : s.includedInCustomPlan;
      return {
        ...s,
        description: enriched?.description || s.description,
        highlight: enriched?.highlight || s.highlight,
        includedInCustomPlan: included,
      };
    });
  }, [computedPlan.stops, aiDescriptions, includedMap]);

  useEffect(() => {
    if (activeCardIndex >= stops.length && stops.length > 0) {
      setActiveCardIndex(stops.length - 1);
    }
  }, [stops.length, activeCardIndex]);

  const practicalGuide = useMemo(
    () => getAirportPracticalGuide(stuckAirport),
    [stuckAirport]
  );

  const effectiveRationale =
    orderRationale ||
    (stops.length > 0
      ? `These stops keep travel simple. Stop 1 is ${formatPlainDuration(stops[0].travelFromPrevMinutes)} from ${stuckAirport.iata}, and the last stop leaves ${formatPlainDuration(stops[stops.length - 1].travelBackToAirportMinutes)} for your trip back before ${formatPlainTime(usableWindow.backAtAirportByHHMM)}.`
      : '');

  const countdownTargetMs = useMemo(() => {
    if (bout.returnAlarm?.active) {
      return bout.returnAlarm.targetTimestampMs;
    }
    return computeTargetTimestampMs(
      bout.date,
      usableWindow.backAtAirportByHHMM,
      usableWindow.usableMinutes
    );
  }, [
    bout.returnAlarm,
    bout.date,
    usableWindow.backAtAirportByHHMM,
    usableWindow.usableMinutes,
  ]);

  const countdownInfo = useMemo(
    () => formatMinuteCountdown(countdownTargetMs, nowMs),
    [countdownTargetMs, nowMs]
  );

  const ringProgress = useMemo(() => {
    const totalWindow = Math.max(60, usableWindow.deadTimeMinutes);
    const ratio = Math.min(
      1,
      Math.max(0.05, countdownInfo.totalRemainingMinutes / totalWindow)
    );
    return ratio;
  }, [countdownInfo.totalRemainingMinutes, usableWindow.deadTimeMinutes]);

  const groupedTimeline = useMemo(() => {
    const groups: Record<TimeOfDaySegment, ItineraryStop[]> = {
      morning: [],
      afternoon: [],
      evening: [],
    };
    stops.forEach((s) => {
      groups[getTimeOfDaySegment(s.arrivalHHMM)].push(s);
    });
    return groups;
  }, [stops]);

  const persistPlanPatch = useCallback(
    (
      overrides?: Partial<{
        stops: ItineraryStop[];
        excludedPlaceIds: string[];
        stopRatings: Record<string, 'up' | 'down'>;
        photoDiary: Record<string, TripPhotoDiaryEntry>;
        savedOfflineAt: string;
        twoHourShortcut: boolean;
      }>,
      toastMsg?: string
    ): KillingTimePlan => {
      const plan: KillingTimePlan = {
        id: savedPlan?.id ?? `kt-${Date.now()}`,
        boutId: bout.id,
        airport: stuckAirport,
        tier: activeTier,
        filters,
        mood,
        budgetMaxLevel,
        twoHourShortcut: overrides?.twoHourShortcut ?? twoHourShortcutOpen,
        excludedPlaceIds: overrides?.excludedPlaceIds ?? excludedPlaceIds,
        stopRatings: overrides?.stopRatings ?? stopRatings,
        photoDiary: overrides?.photoDiary ?? photoDiary,
        savedOfflineAt: overrides?.savedOfflineAt ?? savedOfflineAt ?? undefined,
        window: usableWindow,
        config: windowConfig,
        stops: overrides?.stops ?? stops,
        orderRationale: effectiveRationale,
        source: dataSource,
        generatedAt: new Date().toISOString(),
        aiEnriched: Object.keys(aiDescriptions).length > 0,
        visaAcknowledged,
      };
      onUpdateBout(
        {
          ...bout,
          killingTimePlan: plan,
          updatedAt: new Date().toISOString(),
        },
        toastMsg
      );
      return plan;
    },
    [
      savedPlan?.id,
      bout,
      stuckAirport,
      activeTier,
      filters,
      mood,
      budgetMaxLevel,
      twoHourShortcutOpen,
      excludedPlaceIds,
      stopRatings,
      photoDiary,
      savedOfflineAt,
      usableWindow,
      windowConfig,
      stops,
      effectiveRationale,
      dataSource,
      aiDescriptions,
      visaAcknowledged,
      onUpdateBout,
    ]
  );

  const handleToggleFilter = (id: KillingTimeFilter) => {
    setFilters((prev) =>
      prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]
    );
  };

  const handleToggleFlightScope = (intl: boolean) => {
    setIsInternational(intl);
    setCheckInSecurityMinutes(intl ? 150 : 90);
  };

  const handlePolishWithGemini = async () => {
    if (stops.length === 0) return;
    setIsPolishingAi(true);
    try {
      const res = await generateKillingTimeDescriptionsApi({
        bout,
        airport: stuckAirport,
        tier: activeTier,
        filters,
        window: usableWindow,
        stops,
      });
      const map: Record<string, { description: string; highlight: string }> = {};
      for (const item of res.stops) {
        map[item.placeId] = {
          description: item.description,
          highlight: item.highlight,
        };
      }
      setAiDescriptions(map);
      setOrderRationale(res.orderRationale);
      onNotifyToast('Place notes updated in plain words.');
    } catch {
      onNotifyToast(
        'Using saved place notes. Live updates are not available right now.'
      );
    } finally {
      setIsPolishingAi(false);
    }
  };

  const handleToggleStopInPlan = (placeId: string) => {
    const nextIncluded = !(includedMap[placeId] ?? true);
    const nextMap = { ...includedMap, [placeId]: nextIncluded };
    setIncludedMap(nextMap);

    const updatedStops = stops.map((s) =>
      s.place.id === placeId
        ? { ...s, includedInCustomPlan: nextIncluded }
        : s
    );
    persistPlanPatch(
      { stops: updatedStops },
      nextIncluded
        ? COPY.killingTime.addedStopToast
        : 'Removed stop from your plan.'
    );
  };

  const handleSkipStop = (placeId: string) => {
    const nextExcluded = Array.from(new Set([...excludedPlaceIds, placeId]));
    setExcludedPlaceIds(nextExcluded);
    if (activeCardIndex >= Math.max(0, stops.length - 1)) {
      setActiveCardIndex(Math.max(0, stops.length - 2));
    }
    persistPlanPatch(
      { excludedPlaceIds: nextExcluded },
      'Stop skipped. Showing the next best match.'
    );
  };

  const handleRateStop = (placeId: string, vote: 'up' | 'down') => {
    const nextRatings = { ...stopRatings, [placeId]: vote };
    setStopRatings(nextRatings);
    persistPlanPatch(
      { stopRatings: nextRatings },
      vote === 'up' ? 'Marked as a good stop.' : 'Feedback saved.'
    );
  };

  const handleSaveDiaryPhoto = (
    placeId: string,
    entry: TripPhotoDiaryEntry
  ) => {
    const nextDiary = { ...photoDiary, [placeId]: entry };
    setPhotoDiary(nextDiary);
    persistPlanPatch(
      { photoDiary: nextDiary },
      'Photo added to your trip diary.'
    );
  };

  const handleSaveOffline = async () => {
    if (stops.length === 0) return;
    setSavingOffline(true);
    try {
      const planToSave: KillingTimePlan = {
        id: savedPlan?.id ?? `kt-${Date.now()}`,
        boutId: bout.id,
        airport: stuckAirport,
        tier: activeTier,
        filters,
        mood,
        budgetMaxLevel,
        twoHourShortcut: twoHourShortcutOpen,
        excludedPlaceIds,
        stopRatings,
        photoDiary,
        window: usableWindow,
        config: windowConfig,
        stops,
        orderRationale: effectiveRationale,
        source: dataSource,
        generatedAt: new Date().toISOString(),
        aiEnriched: Object.keys(aiDescriptions).length > 0,
        visaAcknowledged,
      };
      const record = await savePlanOffline(planToSave);
      setSavedOfflineAt(record.savedAt);
      persistPlanPatch(
        { savedOfflineAt: record.savedAt },
        'Plan and photos saved offline.'
      );
    } finally {
      setSavingOffline(false);
    }
  };

  const handleToggleReturnAlarm = () => {
    const currentlyActive = Boolean(bout.returnAlarm?.active);
    if (currentlyActive) {
      onUpdateBout(
        {
          ...bout,
          returnAlarm: null,
          updatedAt: new Date().toISOString(),
        },
        COPY.killingTime.safety.alarmClearedToast
      );
      return;
    }

    const alarm: ReturnAlarm = {
      id: `alarm-${Date.now()}`,
      boutId: bout.id,
      airportIata: stuckAirport.iata,
      backAtAirportByHHMM: usableWindow.backAtAirportByHHMM,
      targetTimestampMs: computeTargetTimestampMs(
        bout.date,
        usableWindow.backAtAirportByHHMM,
        usableWindow.usableMinutes
      ),
      active: true,
      triggered: false,
      createdAt: new Date().toISOString(),
    };

    onUpdateBout(
      {
        ...bout,
        returnAlarm: alarm,
        updatedAt: new Date().toISOString(),
      },
      COPY.killingTime.safety.alarmSetToast(
        formatPlainTime(usableWindow.backAtAirportByHHMM)
      )
    );
  };

  const handleShareWithFamily = async () => {
    const currentPlan: KillingTimePlan = {
      id: savedPlan?.id ?? `kt-${Date.now()}`,
      boutId: bout.id,
      airport: stuckAirport,
      tier: activeTier,
      filters,
      mood,
      budgetMaxLevel,
      window: usableWindow,
      config: windowConfig,
      stops,
      orderRationale: effectiveRationale,
      source: dataSource,
      generatedAt: new Date().toISOString(),
      aiEnriched: Object.keys(aiDescriptions).length > 0,
      visaAcknowledged,
    };
    const shareUrl = buildSharedPlanUrl(bout, currentPlan);
    setLastSharedUrl(shareUrl);
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotifyToast(
        'Read-only family link copied. Anyone with this link can view your stops and return time.'
      );
    } catch {
      onNotifyToast('Family link created below.');
    }
  };

  const airportIdeas = useMemo(
    () => getAirportOnlyIdeas(stuckAirport),
    [stuckAirport]
  );

  const readAloudSummary = useMemo(() => {
    if (!usableWindow.deadTimeQualified) {
      return `${COPY.killingTime.tooShortTitle} ${COPY.killingTime.tooShortBody}`;
    }
    const stopLines = stops
      .filter((s) => s.includedInCustomPlan)
      .map(
        (s) =>
          `Stop ${s.order}: ${s.place.name}, from ${formatPlainTime(s.arrivalHHMM)} to ${formatPlainTime(s.departureHHMM)}. ${s.description}`
      );
    return [
      `Things to do near ${stuckAirport.city} airport.`,
      `Be back at the airport by ${formatAirportLocalTime(usableWindow.backAtAirportByHHMM)}.`,
      `You have ${formatPlainDuration(usableWindow.usableMinutes)} of safe time outside.`,
      effectiveRationale,
      ...stopLines,
    ]
      .filter(Boolean)
      .join(' ');
  }, [usableWindow, stops, stuckAirport.city, effectiveRationale]);

  const detailModalStop = useMemo(
    () => stops.find((s) => s.place.id === detailModalStopId) ?? null,
    [stops, detailModalStopId]
  );

  const offlineReady = Boolean(savedOfflineAt) || isPlanSavedOffline(bout.id);
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - ringProgress);

  // Under 3 hours of wait: show airport-only rest and food card
  if (!usableWindow.deadTimeQualified) {
    return (
      <div className="space-y-5">
        <section
          className="border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
          style={{
            backgroundColor: 'var(--fc-surface)',
            borderColor: 'var(--fc-border)',
            color: 'var(--fc-text)',
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <GeraldMascot size="md" mood="gentle" />
              <div className="space-y-1.5">
                <div className="text-sm font-semibold" style={{ color: 'var(--fc-primary)' }}>
                  {stuckAirport.iata} — {formatPlainDuration(usableWindow.deadTimeMinutes)} wait
                </div>
                <h2 className="text-xl font-bold">
                  {COPY.killingTime.tooShortTitle}
                </h2>
                <p className="text-base leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
                  {COPY.killingTime.tooShortBody}
                </p>
              </div>
            </div>
            <ReadAloudButton
              speechId="killing-time-short"
              text={readAloudSummary}
              className="self-start shrink-0"
            />
          </div>

          <div className="max-w-md pt-1">
            <AirportSelect
              id="kt-short-airport"
              label="Airport you are at right now"
              value={stuckAirport}
              onChange={setStuckAirport}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
            {airportIdeas.map((idea) => (
              <div
                key={idea.id}
                className="p-4 rounded-xl border space-y-1.5"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--fc-primary)' }}>
                  {idea.category}
                </div>
                <div className="text-base font-bold">
                  {idea.title}
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
                  {idea.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const renderStopCard = (stop: ItineraryStop) => {
    const openStatus = getPlaceOpenStatus(
      stop.place,
      dayOfWeek,
      parseHHMMToMinutes(stop.arrivalHHMM)
    );
    const ratingVote = stopRatings[stop.place.id];
    const hasDiaryPhoto = Boolean(photoDiary[stop.place.id]);

    return (
      <article
        key={stop.place.id}
        className={`border rounded-2xl overflow-hidden flex flex-col transition-colors shadow-sm ${
          !stop.includedInCustomPlan ? 'opacity-75' : ''
        }`}
        style={{
          backgroundColor: 'var(--fc-surface)',
          borderColor:
            selectedStopId === stop.place.id
              ? 'var(--fc-primary)'
              : 'var(--fc-border)',
          color: 'var(--fc-text)',
        }}
      >
        <PlacePhotoHero
          placeName={stop.place.name}
          photos={stop.place.photos}
          onOpenGallery={(startIndex) =>
            setGalleryState({
              placeName: stop.place.name,
              photos: stop.place.photos,
              initialIndex: startIndex,
            })
          }
        />

        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold" style={{ color: 'var(--fc-primary)' }}>
                  <span>Stop {stop.order}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatPlainTime(stop.arrivalHHMM)} to{' '}
                    {formatPlainTime(stop.departureHHMM)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatPlainDuration(stop.durationMinutes)}</span>
                </div>
                <h3 className="text-xl font-bold leading-snug">
                  {stop.place.name}
                </h3>
              </div>

              <div
                className="flex items-center gap-1 font-mono text-sm font-bold px-2.5 py-1 rounded-lg border shrink-0"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <Star
                  className="w-4 h-4"
                  style={{ color: 'var(--fc-accent)', fill: 'var(--fc-accent)' }}
                  aria-hidden="true"
                />
                <span className="tabular-nums">{stop.place.rating.toFixed(1)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              {renderOpenStatusBadge(openStatus)}
              <span style={{ color: 'var(--fc-muted)' }} aria-hidden="true">
                ·
              </span>
              <span className="font-semibold">{stop.costLabel}</span>
              <span style={{ color: 'var(--fc-muted)' }} aria-hidden="true">
                ·
              </span>
              <span style={{ color: 'var(--fc-muted)' }}>
                {formatPlainDuration(stop.travelFromPrevMinutes)} travel ({stop.travelDistanceKm} km)
              </span>
            </div>

            <p className="text-base leading-relaxed">
              {stop.description}
            </p>

            {/* Quick accessibility/dietary highlights */}
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium" style={{ color: 'var(--fc-muted)' }}>
              {(stop.place.stepFreeAccess ?? stop.place.wheelchairAccessible) && (
                <span>Step-free access</span>
              )}
              {stop.place.seatingAvailable && <span>· Seating available</span>}
              {stop.place.restroomsNearby && <span>· Restrooms nearby</span>}
              {stop.place.vegetarian && <span>· Vegetarian options</span>}
            </div>

            <div className="text-xs space-y-1" style={{ color: 'var(--fc-muted)' }}>
              <div className="truncate">{stop.place.address}</div>
              {stop.place.photoChecklistPrompt && (
                <div className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--fc-primary)' }}>
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Photo idea: {stop.place.photoChecklistPrompt}
                    {hasDiaryPhoto ? ' (Saved in diary)' : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div
            className="pt-3 border-t space-y-2.5"
            style={{ borderColor: 'var(--fc-border)' }}
          >
            {/* Primary Stop Actions: Add to plan + Skip */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleStopInPlan(stop.place.id)}
                className="flex-1 min-h-[48px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 border transition-colors"
                style={
                  stop.includedInCustomPlan
                    ? {
                        backgroundColor: 'var(--fc-success-bg)',
                        borderColor: 'var(--fc-success-border)',
                        color: 'var(--fc-success)',
                      }
                    : {
                        backgroundColor: 'var(--fc-primary)',
                        borderColor: 'var(--fc-primary)',
                        color: 'var(--fc-primary-fg)',
                      }
                }
              >
                {stop.includedInCustomPlan ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added to plan</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>Add to plan</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSkipStop(stop.place.id)}
                className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 border"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                  color: 'var(--fc-text)',
                }}
              >
                <SkipForward className="w-4 h-4" />
                <span>Skip</span>
              </button>
            </div>

            {/* Secondary Stop Actions: Details, Rating, Maps */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleRateStop(stop.place.id, 'up')}
                  aria-label={`Thumbs up for ${stop.place.name}`}
                  className="min-h-[48px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
                  style={{
                    backgroundColor:
                      ratingVote === 'up'
                        ? 'var(--fc-success-bg)'
                        : 'var(--fc-surface-alt)',
                    borderColor:
                      ratingVote === 'up'
                        ? 'var(--fc-success)'
                        : 'var(--fc-border)',
                    color:
                      ratingVote === 'up'
                        ? 'var(--fc-success)'
                        : 'var(--fc-text)',
                  }}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>Like</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRateStop(stop.place.id, 'down')}
                  aria-label={`Thumbs down for ${stop.place.name}`}
                  className="min-h-[48px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
                  style={{
                    backgroundColor:
                      ratingVote === 'down'
                        ? 'var(--fc-danger-bg)'
                        : 'var(--fc-surface-alt)',
                    borderColor:
                      ratingVote === 'down'
                        ? 'var(--fc-danger)'
                        : 'var(--fc-border)',
                    color:
                      ratingVote === 'down'
                        ? 'var(--fc-danger)'
                        : 'var(--fc-text)',
                  }}
                >
                  <ThumbsDown className="w-4 h-4" />
                  <span>Skip type</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDetailModalStopId(stop.place.id)}
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border text-sm font-bold inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--fc-tint-bg)',
                    borderColor: 'var(--fc-tint-border)',
                    color: 'var(--fc-primary)',
                  }}
                >
                  <Info className="w-4 h-4" />
                  <span>Stop details</span>
                </button>
                <a
                  href={stop.place.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-3.5 py-2 rounded-xl border text-sm font-bold inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                    color: 'var(--fc-primary)',
                  }}
                >
                  <span>Maps</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Header: "Be back at the airport by HH:MM" + Live Countdown Ring */}
      <section
        className="border rounded-2xl overflow-hidden shadow-sm"
        style={{
          backgroundColor: 'var(--fc-surface)',
          borderColor: 'var(--fc-border)',
          color: 'var(--fc-text)',
        }}
      >
        <div
          className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--fc-surface-alt)',
            borderColor: 'var(--fc-border)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Compass className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
            <span className="text-base font-bold">
              {COPY.killingTime.title} — {stuckAirport.city} ({stuckAirport.iata})
            </span>
            <span className="text-xs" style={{ color: 'var(--fc-muted)' }}>
              {dataSource === 'google' ? 'Live Google places' : 'Sample local places'}
              {fromCache ? ' · Cached 24h' : ''}
            </span>
            {offlineReady && (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold"
                style={{
                  backgroundColor: 'var(--fc-success-bg)',
                  borderColor: 'var(--fc-success-border)',
                  color: 'var(--fc-success)',
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Available offline</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ReadAloudButton speechId="killing-time-plan" text={readAloudSummary} />
            <button
              type="button"
              onClick={handleToggleReturnAlarm}
              className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 border transition-colors"
              style={
                bout.returnAlarm?.active
                  ? {
                      backgroundColor: 'var(--fc-success-bg)',
                      borderColor: 'var(--fc-success-border)',
                      color: 'var(--fc-success)',
                    }
                  : {
                      backgroundColor: 'var(--fc-primary)',
                      borderColor: 'var(--fc-primary)',
                      color: 'var(--fc-primary-fg)',
                    }
              }
            >
              {bout.returnAlarm?.active ? (
                <>
                  <BellOff className="w-4 h-4" />
                  <span>Reminder is on · Turn off</span>
                </>
              ) : (
                <>
                  <Bell className="w-4 h-4" />
                  <span>Remind me when to return</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
              Be back at the airport by{' '}
              <span className="font-mono tabular-nums" style={{ color: 'var(--fc-primary)' }}>
                {usableWindow.backAtAirportByHHMM}
              </span>
            </h2>
            <p className="text-base" style={{ color: 'var(--fc-muted)' }}>
              Be at your boarding gate by{' '}
              <strong className="tabular-nums" style={{ color: 'var(--fc-text)' }}>
                {usableWindow.backAtGateByHHMM}
              </strong>{' '}
              ({formatPlainTime(usableWindow.backAtAirportByHHMM)} terminal arrival · New departure{' '}
              <span className="tabular-nums">{windowConfig.departureTimeHHMM}</span>).
            </p>
            <p className="text-base font-medium">
              Safe time outside:{' '}
              <span className="font-bold" style={{ color: 'var(--fc-success)' }}>
                {formatPlainDuration(usableWindow.usableMinutes)}
              </span>
            </p>
          </div>

          {/* Live Countdown Ring (updates every minute) */}
          <div
            className="flex items-center gap-4 p-4 rounded-2xl border shrink-0"
            style={{
              backgroundColor: 'var(--fc-surface-alt)',
              borderColor: 'var(--fc-border)',
            }}
          >
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg
                className="w-24 h-24 -rotate-90"
                viewBox="0 0 96 96"
                aria-hidden="true"
              >
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--fc-border)"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--fc-primary)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-base font-bold tabular-nums leading-none">
                  {countdownInfo.label}
                </span>
                <span className="text-[11px] font-medium mt-1" style={{ color: 'var(--fc-muted)' }}>
                  left
                </span>
              </div>
            </div>
            <div className="space-y-0.5 text-sm">
              <p className="font-bold">Live return timer</p>
              <p style={{ color: 'var(--fc-muted)' }}>Updates every minute</p>
              <p className="font-mono text-xs font-semibold tabular-nums" style={{ color: 'var(--fc-primary)' }}>
                Target: {usableWindow.backAtAirportByHHMM}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Exact Safety Warning */}
      <div
        role="note"
        className="p-4 sm:p-5 rounded-2xl border flex items-start gap-3"
        style={{
          backgroundColor: 'var(--fc-warning-bg)',
          borderColor: 'var(--fc-warning-border)',
          color: 'var(--fc-text)',
        }}
      >
        <ShieldAlert
          className="w-5 h-5 shrink-0 mt-0.5"
          style={{ color: 'var(--fc-warning)' }}
        />
        <div className="space-y-1">
          <p className="text-base font-semibold leading-relaxed">
            Leave the airport only if you are sure you can be back in time. Check whether you need a transit visa.
          </p>
          <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
            {COPY.killingTime.safety.hoursNotice}
          </p>
        </div>
      </div>

      {usableWindow.isAfterDark && (
        <div
          className="p-4 rounded-xl border flex items-start gap-3 text-sm"
          style={{
            backgroundColor: 'var(--fc-surface-alt)',
            borderColor: 'var(--fc-border)',
            color: 'var(--fc-text)',
          }}
        >
          <Moon className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--fc-primary)' }} />
          <span>{COPY.killingTime.safety.afterDarkNotice}</span>
        </div>
      )}

      {/* 3. Mood Picker, Airport Buffers, Filters & Budget Slider */}
      <section
        className="border rounded-2xl p-4 sm:p-6 space-y-5 shadow-sm"
        style={{
          backgroundColor: 'var(--fc-surface)',
          borderColor: 'var(--fc-border)',
          color: 'var(--fc-text)',
        }}
      >
        {/* Mood & Energy Picker */}
        <div className="space-y-2.5">
          <p className="text-base font-bold">How are you feeling right now?</p>
          <div className="flex flex-wrap gap-2">
            {MOOD_OPTIONS.map((opt) => {
              const active = mood === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMood(active ? null : opt.id)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--fc-primary)',
                          borderColor: 'var(--fc-primary)',
                          color: 'var(--fc-primary-fg)',
                        }
                      : {
                          backgroundColor: 'var(--fc-surface-alt)',
                          borderColor: 'var(--fc-border)',
                          color: 'var(--fc-text)',
                        }
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Airport & Time Buffer Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-3 border-t" style={{ borderColor: 'var(--fc-border)' }}>
          <div className="md:col-span-5">
            <AirportSelect
              id="kt-stuck-airport"
              label="Airport you are waiting at"
              value={stuckAirport}
              onChange={(ap) => {
                setStuckAirport(ap);
                setAiDescriptions({});
                setOrderRationale('');
              }}
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--fc-muted)' }}>
              Security and check-in time
            </label>
            <div
              className="grid grid-cols-2 gap-1 p-1 border rounded-xl"
              style={{
                backgroundColor: 'var(--fc-surface-alt)',
                borderColor: 'var(--fc-border)',
              }}
            >
              <button
                type="button"
                onClick={() => handleToggleFlightScope(true)}
                className="min-h-[48px] px-2 text-xs font-bold rounded-lg transition-colors"
                style={
                  isInternational
                    ? {
                        backgroundColor: 'var(--fc-primary)',
                        color: 'var(--fc-primary-fg)',
                      }
                    : { color: 'var(--fc-text)' }
                }
              >
                Intl (2h 30m)
              </button>
              <button
                type="button"
                onClick={() => handleToggleFlightScope(false)}
                className="min-h-[48px] px-2 text-xs font-bold rounded-lg transition-colors"
                style={
                  !isInternational
                    ? {
                        backgroundColor: 'var(--fc-primary)',
                        color: 'var(--fc-primary-fg)',
                      }
                    : { color: 'var(--fc-text)' }
                }
              >
                Dom (1h 30m)
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="kt-exit-mins" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--fc-muted)' }}>
              Leave time (min)
            </label>
            <input
              id="kt-exit-mins"
              type="number"
              min={10}
              max={120}
              step={5}
              value={exitMinutes}
              onChange={(e) =>
                setExitMinutes(Math.max(10, Number(e.target.value) || 45))
              }
              className="w-full min-h-[48px] px-3 border rounded-xl font-mono text-base"
              style={{
                backgroundColor: 'var(--fc-surface)',
                borderColor: 'var(--fc-border)',
                color: 'var(--fc-text)',
              }}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="kt-reentry-mins" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--fc-muted)' }}>
              Return time (min)
            </label>
            <input
              id="kt-reentry-mins"
              type="number"
              min={10}
              max={120}
              step={5}
              value={reEntryMinutes}
              onChange={(e) =>
                setReEntryMinutes(Math.max(10, Number(e.target.value) || 45))
              }
              className="w-full min-h-[48px] px-3 border rounded-xl font-mono text-base"
              style={{
                backgroundColor: 'var(--fc-surface)',
                borderColor: 'var(--fc-border)',
                color: 'var(--fc-text)',
              }}
            />
          </div>
        </div>

        {/* Plan Length Tiers + 2-Hour Shortcut */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(['quick_escape', 'half_day', 'full_day'] as KillingTimeTier[]).map(
            (tierKey) => {
              const isSelected = activeTier === tierKey;
              const isRecommended = usableWindow.recommendedTier === tierKey;
              return (
                <button
                  key={tierKey}
                  type="button"
                  onClick={() => setTierOverride(tierKey)}
                  className="min-h-[48px] p-4 rounded-xl border text-left transition-colors"
                  style={
                    isSelected
                      ? {
                          backgroundColor: 'var(--fc-tint-bg)',
                          borderColor: 'var(--fc-primary)',
                        }
                      : {
                          backgroundColor: 'var(--fc-surface-alt)',
                          borderColor: 'var(--fc-border)',
                        }
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold">
                      {COPY.killingTime.tiers[tierKey].title}
                    </span>
                    {isRecommended && (
                      <span className="text-xs font-bold" style={{ color: 'var(--fc-primary)' }}>
                        Best match
                      </span>
                    )}
                  </div>
                  <p className="text-sm mt-1 leading-snug" style={{ color: 'var(--fc-muted)' }}>
                    {COPY.killingTime.tiers[tierKey].subtitle}
                  </p>
                </button>
              );
            }
          )}
        </div>

        {/* Accessibility, Comfort & Dietary Filters */}
        <div className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--fc-border)' }}>
          <div className="space-y-2">
            <span className="block text-sm font-bold">
              Comfort &amp; easy access
            </span>
            <div className="flex flex-wrap gap-2">
              {COMFORT_FILTERS.map((f) => {
                const active = filters.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleFilter(f.id)}
                    className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--fc-primary)',
                            borderColor: 'var(--fc-primary)',
                            color: 'var(--fc-primary-fg)',
                          }
                        : {
                            backgroundColor: 'var(--fc-surface-alt)',
                            borderColor: 'var(--fc-border)',
                            color: 'var(--fc-text)',
                          }
                    }
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-bold">
              Food &amp; dietary needs
            </span>
            <div className="flex flex-wrap gap-2">
              {DIETARY_FILTERS.map((f) => {
                const active = filters.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleFilter(f.id)}
                    className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--fc-primary)',
                            borderColor: 'var(--fc-primary)',
                            color: 'var(--fc-primary-fg)',
                          }
                        : {
                            backgroundColor: 'var(--fc-surface-alt)',
                            borderColor: 'var(--fc-border)',
                            color: 'var(--fc-text)',
                          }
                    }
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Budget Slider */}
          <div className="pt-1 max-w-md space-y-2">
            <div className="flex items-center justify-between text-sm font-bold">
              <label htmlFor="kt-budget-slider">Maximum spend per stop</label>
              <span style={{ color: 'var(--fc-primary)' }}>
                {BUDGET_LABELS[budgetMaxLevel]}
              </span>
            </div>
            <input
              id="kt-budget-slider"
              type="range"
              min={0}
              max={3}
              step={1}
              value={budgetMaxLevel}
              onChange={(e) =>
                setBudgetMaxLevel(Number(e.target.value) as BudgetMaxLevel)
              }
              className="w-full h-3 accent-[var(--fc-primary)] cursor-pointer"
            />
            <div className="flex justify-between text-xs font-medium" style={{ color: 'var(--fc-muted)' }}>
              <span>Free</span>
              <span>$</span>
              <span>$$</span>
              <span>$$$</span>
            </div>
          </div>
        </div>
      </section>

      {/* Tight Buffers Gate */}
      {!usableWindow.canLeaveAirport && (
        <section
          className="border rounded-2xl p-5 space-y-4 shadow-sm"
          style={{
            backgroundColor: 'var(--fc-surface)',
            borderColor: 'var(--fc-border)',
          }}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--fc-warning)' }} />
            <div className="space-y-1">
              <h3 className="text-base font-bold">
                Not enough safe time outside (only{' '}
                {formatPlainDuration(usableWindow.usableMinutes)} available)
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
                {COPY.killingTime.tightBuffersNote}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {airportIdeas.map((idea) => (
              <div
                key={idea.id}
                className="p-4 rounded-xl border space-y-1"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="text-xs font-bold" style={{ color: 'var(--fc-primary)' }}>
                  {idea.category}
                </div>
                <div className="text-sm font-bold">{idea.title}</div>
                <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                  {idea.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* International Transit Visa Prompt */}
      {usableWindow.canLeaveAirport &&
        usableWindow.needsTransitVisaCheck &&
        !visaAcknowledged && (
          <section
            className="border-2 rounded-2xl p-5 space-y-3 shadow-sm"
            style={{
              backgroundColor: 'var(--fc-surface)',
              borderColor: 'var(--fc-primary)',
            }}
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--fc-primary)' }} />
              <div className="space-y-1">
                <h3 className="text-base font-bold">
                  {COPY.killingTime.safety.visaPromptTitle}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
                  {COPY.killingTime.safety.visaPromptBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVisaAcknowledged(true)}
              className="min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2"
              style={{
                backgroundColor: 'var(--fc-primary)',
                color: 'var(--fc-primary-fg)',
              }}
            >
              <Check className="w-4 h-4" />
              <span>{COPY.killingTime.safety.visaAcknowledgeLabel}</span>
            </button>
          </section>
        )}

      {/* Out-of-Airport Outing Section */}
      {usableWindow.canLeaveAirport &&
        (!usableWindow.needsTransitVisaCheck || visaAcknowledged) && (
          <div className="space-y-6">
            {/* Shortcut Plan: "If you only have 2 hours" */}
            <section
              className="border rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
              style={{
                backgroundColor: 'var(--fc-tint-bg)',
                borderColor: 'var(--fc-tint-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Zap className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
                  <div>
                    <h3 className="font-display text-lg font-bold">
                      If you only have 2 hours
                    </h3>
                    <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                      A quick shortcut: one thing to see, one warm meal, and the fastest way back.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTwoHourShortcutOpen((v) => !v)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border text-sm font-bold"
                  style={{
                    backgroundColor: twoHourShortcutOpen
                      ? 'var(--fc-primary)'
                      : 'var(--fc-surface)',
                    borderColor: 'var(--fc-primary)',
                    color: twoHourShortcutOpen
                      ? 'var(--fc-primary-fg)'
                      : 'var(--fc-primary)',
                  }}
                >
                  {twoHourShortcutOpen ? 'Hide 2-hour shortcut' : 'Show 2-hour shortcut'}
                </button>
              </div>

              {twoHourShortcutOpen && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div
                    className="rounded-xl border p-4 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--fc-surface)',
                      borderColor: 'var(--fc-border)',
                    }}
                  >
                    <p className="text-xs font-bold uppercase" style={{ color: 'var(--fc-primary)' }}>
                      1. One thing to see
                    </p>
                    {twoHourShortcut.seeStop ? (
                      <>
                        <p className="font-bold text-base">{twoHourShortcut.seeStop.place.name}</p>
                        <p className="text-sm tabular-nums" style={{ color: 'var(--fc-muted)' }}>
                          {twoHourShortcut.seeStop.arrivalHHMM} – {twoHourShortcut.seeStop.departureHHMM} ·{' '}
                          {twoHourShortcut.seeStop.costLabel}
                        </p>
                        <a
                          href={twoHourShortcut.seeStop.place.googleMapsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-bold underline"
                          style={{ color: 'var(--fc-primary)' }}
                        >
                          View on Google Maps <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    ) : (
                      <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                        No short sightseeing stop nearby.
                      </p>
                    )}
                  </div>

                  <div
                    className="rounded-xl border p-4 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--fc-surface)',
                      borderColor: 'var(--fc-border)',
                    }}
                  >
                    <p className="text-xs font-bold uppercase" style={{ color: 'var(--fc-primary)' }}>
                      2. One meal
                    </p>
                    {twoHourShortcut.mealStop ? (
                      <>
                        <p className="font-bold text-base">{twoHourShortcut.mealStop.place.name}</p>
                        <p className="text-sm tabular-nums" style={{ color: 'var(--fc-muted)' }}>
                          {twoHourShortcut.mealStop.arrivalHHMM} – {twoHourShortcut.mealStop.departureHHMM} ·{' '}
                          {twoHourShortcut.mealStop.costLabel}
                        </p>
                        <a
                          href={twoHourShortcut.mealStop.place.googleMapsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-bold underline"
                          style={{ color: 'var(--fc-primary)' }}
                        >
                          View on Google Maps <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    ) : (
                      <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                        Grab a warm meal near the terminal entrance.
                      </p>
                    )}
                  </div>

                  <div
                    className="rounded-xl border p-4 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--fc-surface)',
                      borderColor: 'var(--fc-border)',
                    }}
                  >
                    <p className="text-xs font-bold uppercase" style={{ color: 'var(--fc-success)' }}>
                      3. Fastest way back
                    </p>
                    <p className="text-sm leading-relaxed">
                      {twoHourShortcut.fastestReturnNote}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Action Bar: Deck/Grid/Map + Save Offline + Share with Family + Polish + Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                className="inline-flex p-1 border rounded-xl"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setViewMode('deck')}
                  className="min-h-[48px] px-3.5 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-1.5"
                  style={
                    viewMode === 'deck'
                      ? {
                          backgroundColor: 'var(--fc-primary)',
                          color: 'var(--fc-primary-fg)',
                        }
                      : { color: 'var(--fc-text)' }
                  }
                >
                  <Layers className="w-4 h-4" />
                  <span>Swipe cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className="min-h-[48px] px-3.5 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-1.5"
                  style={
                    viewMode === 'grid'
                      ? {
                          backgroundColor: 'var(--fc-primary)',
                          color: 'var(--fc-primary-fg)',
                        }
                      : { color: 'var(--fc-text)' }
                  }
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>All stops</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className="min-h-[48px] px-3.5 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-1.5"
                  style={
                    viewMode === 'map'
                      ? {
                          backgroundColor: 'var(--fc-primary)',
                          color: 'var(--fc-primary-fg)',
                        }
                      : { color: 'var(--fc-text)' }
                  }
                >
                  <MapIcon className="w-4 h-4" />
                  <span>Map</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePolishWithGemini}
                  disabled={isPolishingAi || stops.length === 0}
                  className="min-h-[48px] px-4 py-2 border rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--fc-surface)',
                    borderColor: 'var(--fc-border)',
                    color: 'var(--fc-text)',
                  }}
                >
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--fc-primary)' }} />
                  <span>
                    {isPolishingAi ? 'Updating notes...' : 'Helpful place notes'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSaveOffline()}
                  disabled={savingOffline || stops.length === 0}
                  className="min-h-[48px] px-4 py-2 border rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                  style={
                    offlineReady
                      ? {
                          backgroundColor: 'var(--fc-success-bg)',
                          borderColor: 'var(--fc-success-border)',
                          color: 'var(--fc-success)',
                        }
                      : {
                          backgroundColor: 'var(--fc-surface)',
                          borderColor: 'var(--fc-border)',
                          color: 'var(--fc-text)',
                        }
                  }
                >
                  {offlineReady ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <WifiOff className="w-4 h-4" />
                  )}
                  <span>
                    {savingOffline
                      ? 'Saving offline...'
                      : offlineReady
                        ? 'Available offline'
                        : 'Save plan offline'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShareWithFamily()}
                  disabled={stops.length === 0}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--fc-primary)',
                    color: 'var(--fc-primary-fg)',
                  }}
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share plan with family</span>
                </button>

                <button
                  type="button"
                  onClick={() => fetchPlaces(true)}
                  disabled={isLoadingPlaces}
                  className="min-h-[48px] px-4 py-2 border rounded-xl text-sm font-semibold inline-flex items-center gap-2"
                  style={{
                    backgroundColor: 'var(--fc-surface)',
                    borderColor: 'var(--fc-border)',
                    color: 'var(--fc-text)',
                  }}
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isLoadingPlaces ? 'animate-spin' : ''}`}
                  />
                  <span>Update places</span>
                </button>
              </div>
            </div>

            {/* Family Share Link Preview Box */}
            {lastSharedUrl && (
              <div
                className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--fc-tint-bg)',
                  borderColor: 'var(--fc-tint-border)',
                }}
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-bold">
                    Read-only family link ready
                  </p>
                  <p className="text-xs font-mono truncate" style={{ color: 'var(--fc-muted)' }}>
                    {lastSharedUrl}
                  </p>
                </div>
                <a
                  href={lastSharedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
                  style={{
                    backgroundColor: 'var(--fc-primary)',
                    color: 'var(--fc-primary-fg)',
                  }}
                >
                  <span>Preview family view</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}

            {isLoadingPlaces && (
              <div className="space-y-4">
                <div
                  className="p-5 rounded-2xl border flex items-center gap-4"
                  style={{
                    backgroundColor: 'var(--fc-surface)',
                    borderColor: 'var(--fc-border)',
                  }}
                >
                  <GeraldMascot size="sm" mood="camera" />
                  <div className="space-y-1">
                    <div className="text-base font-bold">
                      {COPY.killingTime.loadingPhotos}
                    </div>
                    <div className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                      Checking open hours and travel times near {stuckAirport.city}...
                    </div>
                  </div>
                </div>
                <PlacesListSkeleton
                  count={2}
                  label={COPY.killingTime.loadingPhotos}
                />
              </div>
            )}

            {placesError && !isLoadingPlaces && (
              <div
                className="p-4 rounded-xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--fc-warning-bg)',
                  borderColor: 'var(--fc-warning-border)',
                }}
              >
                {placesError}
              </div>
            )}

            {/* Day-Strip Timeline Grouped by Morning / Afternoon / Evening */}
            {!isLoadingPlaces && stops.length > 0 && (
              <section
                className="border rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
                style={{
                  backgroundColor: 'var(--fc-surface)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <List className="w-4 h-4" style={{ color: 'var(--fc-primary)' }} />
                    <span>Day-strip timeline (local airport time)</span>
                  </h3>
                  <span className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                    {effectiveRationale}
                  </span>
                </div>

                {/* Time of day strip segments */}
                <div className="space-y-3">
                  {(['morning', 'afternoon', 'evening'] as TimeOfDaySegment[]).map(
                    (segment) => {
                      const segStops = groupedTimeline[segment];
                      if (segStops.length === 0) return null;
                      return (
                        <div key={segment} className="space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--fc-muted)' }}>
                            {SEGMENT_LABELS[segment]}
                          </div>
                          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
                            {segStops[0].order === 1 && (
                              <>
                                <div
                                  className="min-w-[135px] p-3 rounded-xl border shrink-0"
                                  style={{
                                    backgroundColor: 'var(--fc-surface-alt)',
                                    borderColor: 'var(--fc-border)',
                                  }}
                                >
                                  <div className="font-mono text-xs font-semibold tabular-nums" style={{ color: 'var(--fc-muted)' }}>
                                    {formatPlainTime(usableWindow.airportExitHHMM)}
                                  </div>
                                  <div className="text-sm font-bold mt-0.5">
                                    Leave {stuckAirport.iata}
                                  </div>
                                  <div className="text-xs" style={{ color: 'var(--fc-muted)' }}>
                                    Terminal exit
                                  </div>
                                </div>
                              </>
                            )}

                            {segStops.map((stop) => {
                              const idxInAll = stops.findIndex(
                                (s) => s.place.id === stop.place.id
                              );
                              return (
                                <React.Fragment key={`tl-${stop.place.id}`}>
                                  <div
                                    className="flex items-center px-1 text-xs font-semibold shrink-0"
                                    style={{ color: 'var(--fc-primary)' }}
                                  >
                                    → {formatPlainDuration(stop.travelFromPrevMinutes)} →
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedStopId(stop.place.id);
                                      if (idxInAll >= 0) setActiveCardIndex(idxInAll);
                                    }}
                                    className={`min-w-[200px] min-h-[48px] p-3 rounded-xl border text-left shrink-0 transition-colors ${
                                      !stop.includedInCustomPlan ? 'opacity-60' : ''
                                    }`}
                                    style={
                                      selectedStopId === stop.place.id
                                        ? {
                                            backgroundColor: 'var(--fc-tint-bg)',
                                            borderColor: 'var(--fc-primary)',
                                          }
                                        : {
                                            backgroundColor: 'var(--fc-surface-alt)',
                                            borderColor: 'var(--fc-border)',
                                          }
                                    }
                                  >
                                    <div
                                      className="font-mono text-xs font-semibold tabular-nums"
                                      style={{ color: 'var(--fc-primary)' }}
                                    >
                                      {formatPlainTime(stop.arrivalHHMM)} –{' '}
                                      {formatPlainTime(stop.departureHHMM)}
                                    </div>
                                    <div className="text-sm font-bold truncate mt-0.5">
                                      Stop {stop.order}: {stop.place.name}
                                    </div>
                                    <div className="text-xs" style={{ color: 'var(--fc-muted)' }}>
                                      {formatPlainDuration(stop.durationMinutes)} · {stop.costLabel}
                                    </div>
                                  </button>
                                </React.Fragment>
                              );
                            })}

                            {segStops[segStops.length - 1].order === stops.length && (
                              <>
                                <div
                                  className="flex items-center px-1 text-xs font-semibold shrink-0"
                                  style={{ color: 'var(--fc-success)' }}
                                >
                                  → {formatPlainDuration(stops[stops.length - 1].travelBackToAirportMinutes)} →
                                </div>
                                <div
                                  className="min-w-[155px] p-3 rounded-xl border shrink-0"
                                  style={{
                                    backgroundColor: 'var(--fc-success-bg)',
                                    borderColor: 'var(--fc-success-border)',
                                  }}
                                >
                                  <div
                                    className="font-mono text-xs font-semibold tabular-nums"
                                    style={{ color: 'var(--fc-success)' }}
                                  >
                                    By {formatPlainTime(usableWindow.backAtAirportByHHMM)}
                                  </div>
                                  <div className="text-sm font-bold mt-0.5">
                                    Be back at {stuckAirport.iata}
                                  </div>
                                  <div className="text-xs" style={{ color: 'var(--fc-success)' }}>
                                    Security &amp; gate
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </section>
            )}

            {excludedPlaceIds.length > 0 && (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border" style={{ backgroundColor: 'var(--fc-surface-alt)', borderColor: 'var(--fc-border)' }}>
                <span className="text-sm">
                  You skipped {excludedPlaceIds.length}{' '}
                  {excludedPlaceIds.length === 1 ? 'stop' : 'stops'}.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setExcludedPlaceIds([]);
                    persistPlanPatch({ excludedPlaceIds: [] }, 'Restored skipped stops.');
                  }}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-lg border text-sm font-bold inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--fc-surface)',
                    borderColor: 'var(--fc-border)',
                    color: 'var(--fc-primary)',
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Show skipped stops again</span>
                </button>
              </div>
            )}

            {/* Empty Stops Fallback */}
            {!isLoadingPlaces && stops.length === 0 && (
              <div
                className="p-6 rounded-2xl border flex flex-col sm:flex-row items-center gap-4"
                style={{
                  backgroundColor: 'var(--fc-surface)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <GeraldMascot size="md" mood="gentle" />
                <div className="space-y-1">
                  <div className="text-base font-bold">
                    No nearby places match those choices right now.
                  </div>
                  <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                    Try turning off one filter, raising your budget slider, or choosing a shorter outing.
                  </p>
                </div>
              </div>
            )}

            {/* Map View */}
            {!isLoadingPlaces && stops.length > 0 && viewMode === 'map' && (
              <KillingTimeMapView
                airport={stuckAirport}
                stops={stops}
                selectedStopId={selectedStopId}
                onSelectStop={setSelectedStopId}
              />
            )}

            {/* Swipeable Stop Card Deck */}
            {!isLoadingPlaces && stops.length > 0 && viewMode === 'deck' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold" style={{ color: 'var(--fc-muted)' }}>
                    Swipe card left or right, or use the buttons below (Stop {activeCardIndex + 1} of{' '}
                    {stops.length})
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={activeCardIndex === 0}
                      onClick={() => setActiveCardIndex((i) => Math.max(0, i - 1))}
                      className="min-h-[48px] px-4 py-2 rounded-xl border text-sm font-bold inline-flex items-center gap-1 disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--fc-surface)',
                        borderColor: 'var(--fc-border)',
                        color: 'var(--fc-text)',
                      }}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous stop</span>
                    </button>
                    <button
                      type="button"
                      disabled={activeCardIndex >= stops.length - 1}
                      onClick={() =>
                        setActiveCardIndex((i) => Math.min(stops.length - 1, i + 1))
                      }
                      className="min-h-[48px] px-4 py-2 rounded-xl border text-sm font-bold inline-flex items-center gap-1 disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--fc-surface)',
                        borderColor: 'var(--fc-border)',
                        color: 'var(--fc-text)',
                      }}
                    >
                      <span>Next stop</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div
                  className="max-w-2xl mx-auto"
                  onTouchStart={(e) => {
                    swipeStartX.current = e.touches[0]?.clientX ?? null;
                  }}
                  onTouchEnd={(e) => {
                    if (swipeStartX.current == null) return;
                    const dx = (e.changedTouches[0]?.clientX ?? 0) - swipeStartX.current;
                    swipeStartX.current = null;
                    if (Math.abs(dx) > 50) {
                      if (dx < 0) {
                        setActiveCardIndex((i) => Math.min(stops.length - 1, i + 1));
                      } else {
                        setActiveCardIndex((i) => Math.max(0, i - 1));
                      }
                    }
                  }}
                >
                  {stops[activeCardIndex] && renderStopCard(stops[activeCardIndex])}
                </div>
              </div>
            )}

            {/* All Stops Grid View */}
            {!isLoadingPlaces && stops.length > 0 && viewMode === 'grid' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {stops.map((stop) => renderStopCard(stop))}
              </div>
            )}

            {/* Trip Photo Diary */}
            {Object.keys(photoDiary).length > 0 && (
              <section
                className="border rounded-2xl p-5 space-y-4 shadow-sm"
                style={{
                  backgroundColor: 'var(--fc-surface)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="flex items-center gap-2">
                  <Camera className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
                  <h3 className="font-display text-lg font-bold">
                    Your trip photo diary
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {Object.entries(photoDiary).map(([placeId, entry]) => (
                    <div
                      key={placeId}
                      className="rounded-xl overflow-hidden border"
                      style={{
                        backgroundColor: 'var(--fc-surface-alt)',
                        borderColor: 'var(--fc-border)',
                      }}
                    >
                      <img
                        src={entry.dataUrl}
                        alt={entry.caption || 'Trip diary memory'}
                        className="w-full h-40 object-cover"
                      />
                      <div className="p-3 space-y-1">
                        <p className="font-bold text-sm">{entry.caption}</p>
                        <p className="text-xs" style={{ color: 'var(--fc-muted)' }}>
                          {entry.prompt}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Practical Tools Section */}
            <section
              className="border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
              style={{
                backgroundColor: 'var(--fc-surface)',
                borderColor: 'var(--fc-border)',
              }}
            >
              <div>
                <h3 className="font-display text-xl font-bold">
                  Practical airport &amp; city tools ({stuckAirport.iata})
                </h3>
                <p className="text-sm mt-1" style={{ color: 'var(--fc-muted)' }}>
                  Handy details for bags, trains, payments, and getting around smoothly.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left Luggage */}
                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                  }}
                >
                  <div className="flex items-center gap-2 font-bold text-base">
                    <Briefcase className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
                    <span>Left-luggage storage</span>
                  </div>
                  <div className="space-y-3">
                    {practicalGuide.leftLuggage.map((spot) => (
                      <div key={spot.id} className="text-sm space-y-0.5">
                        <p className="font-bold">{spot.name}</p>
                        <p style={{ color: 'var(--fc-muted)' }}>{spot.location}</p>
                        <p style={{ color: 'var(--fc-muted)' }}>
                          {spot.hours} · {spot.typicalCost}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Airport-to-city transport */}
                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                  }}
                >
                  <div className="flex items-center gap-2 font-bold text-base">
                    <Train className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
                    <span>Getting to and from {stuckAirport.city}</span>
                  </div>
                  <div className="space-y-3">
                    {practicalGuide.transportOptions.map((opt) => (
                      <div key={opt.id} className="text-sm space-y-0.5">
                        <p className="font-bold">
                          {opt.mode} ({opt.duration})
                        </p>
                        <p style={{ color: 'var(--fc-muted)' }}>
                          {opt.route} · Typical fare: {opt.typicalFare}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--fc-muted)' }}>
                          {opt.stepFreeNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payments tip */}
                <div
                  className="rounded-2xl border p-4 space-y-2"
                  style={{
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                  }}
                >
                  <div className="flex items-center gap-2 font-bold text-base">
                    <Banknote className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
                    <span>Paying for food and tickets</span>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
                    {practicalGuide.paymentsTip}
                  </p>
                </div>

                {/* Short Local Tips */}
                <div
                  className="rounded-2xl border p-4 space-y-2"
                  style={{
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                  }}
                >
                  <div className="flex items-center gap-2 font-bold text-base">
                    <Info className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
                    <span>Helpful local tips</span>
                  </div>
                  <ul className="space-y-1.5 text-sm list-disc pl-5" style={{ color: 'var(--fc-muted)' }}>
                    {practicalGuide.localTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          </div>
        )}

      {/* Photo Lightbox Modal (up to 4 photos) */}
      {galleryState && (
        <PlacePhotoModal
          placeName={galleryState.placeName}
          photos={galleryState.photos}
          initialIndex={galleryState.initialIndex}
          onClose={() => setGalleryState(null)}
        />
      )}

      {/* Stop Detail Modal */}
      {detailModalStop && (
        <StopDetailModal
          stop={detailModalStop}
          openStatus={getPlaceOpenStatus(
            detailModalStop.place,
            dayOfWeek,
            parseHHMMToMinutes(detailModalStop.arrivalHHMM)
          )}
          rating={stopRatings[detailModalStop.place.id]}
          diaryEntry={photoDiary[detailModalStop.place.id]}
          onRate={handleRateStop}
          onSaveDiaryPhoto={handleSaveDiaryPhoto}
          onClose={() => setDetailModalStopId(null)}
        />
      )}
    </div>
  );
};
