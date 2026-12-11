import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  HelpCircle,
  Pencil,
  Plane,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { ClaimPanel } from '../components/ClaimPanel';
import { DataSourceBadge } from '../components/DataSourceBadge';
import { DepartureBoardBanner } from '../components/DepartureBoardBanner';
import { EmergencyContactCard } from '../components/EmergencyContactCard';
import { FlightNavigationBoard } from '../components/FlightNavigationBoard';
import { GamePlanPanel } from '../components/GamePlanPanel';
import { GeraldChatPanel } from '../components/GeraldChatPanel';
import { KillingTimePanel } from '../components/KillingTimePanel';
import { ReadAloudButton } from '../components/ReadAloudButton';
import { ReceiptsPanel } from '../components/ReceiptsPanel';
import { ClaimStatusText, StatusIndicator } from '../components/StatusIndicator';
import { TripTracker } from '../components/TripTracker';
import { COPY } from '../lib/copy';
import { formatAirportLocalTime, formatPlainDate } from '../lib/dateFormat';
import { toUserErrorMessage } from '../lib/errors';
import {
  buildNavigationPlanFromBout,
  PreviewStageOverride,
} from '../lib/flightNavigation';
import { triggerHaptic } from '../lib/haptics';
import { useI18n } from '../lib/i18n';
import { FC_EASE } from '../lib/motion';
import {
  evaluateCompensation,
  formatMinutesAsDuration,
  getDisruptionSeverity,
} from '../lib/rulesEngine';
import { generateGamePlanApi } from '../services/aiService';
import {
  fetchLiveAlternateFlights,
  fetchLiveNearbyHotels,
} from '../services/flightDataProvider';
import {
  AlternateFlight,
  Bout,
  ChatMessage,
  ClaimRecord,
  DisruptionReason,
  FlightStatus,
  Receipt,
  UserSettings,
} from '../types/flightClub';

export type BoutTab =
  | 'overview'
  | 'navigation'
  | 'game_plan'
  | 'killing_time'
  | 'help'
  | 'claim'
  | 'receipts';

interface BoutDetailPageProps {
  bout: Bout;
  chatMessages: ChatMessage[];
  settings: UserSettings;
  initialTab?: BoutTab;
  isOffline?: boolean;
  isRefreshing?: boolean;
  cooldownUntilMs?: number;
  quotaPausedNotice?: string | null;
  onRefreshFlightStatus?: () => void;
  onUpdateSettings: (settings: UserSettings) => void;
  onBack: () => void;
  onEditBout: () => void;
  onUpdateBout: (
    updated: Bout,
    toastMsg?: string,
    options?: {
      undoLabel?: string;
      celebrationTitle?: string;
      celebrationSubtitle?: string;
    }
  ) => void;
  onSummonOpponent: (preset: {
    status: FlightStatus;
    delayMinutes: number;
    reason: DisruptionReason;
    missedConnection?: boolean;
    label: string;
  }) => void;
  onUpdateMessages: (messages: ChatMessage[]) => void;
  onNotifyToast: (msg: string) => void;
  onRebookMe?: () => void;
}

export const BoutDetailPage: React.FC<BoutDetailPageProps> = ({
  bout,
  chatMessages,
  settings,
  initialTab = 'overview',
  isOffline = false,
  isRefreshing = false,
  cooldownUntilMs = 0,
  quotaPausedNotice = null,
  onRefreshFlightStatus,
  onUpdateSettings,
  onBack,
  onEditBout,
  onUpdateBout,
  onSummonOpponent,
  onUpdateMessages,
  onNotifyToast,
  onRebookMe,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const { t } = useI18n();
  const isDisrupted = bout.status !== 'on_time' || Boolean(bout.missedConnection);

  const [activeTab, setActiveTab] = useState<BoutTab>(initialTab);
  const [navPreviewStage, setNavPreviewStage] =
    useState<PreviewStageOverride>('auto');
  const navPlan = useMemo(
    () => buildNavigationPlanFromBout(bout, navPreviewStage),
    [bout, navPreviewStage]
  );
  // Calm Mode: hide secondary content on disrupted flights until the user taps "See more"
  // or picks one of the 3 main next-step buttons
  const [showMoreDetails, setShowMoreDetails] = useState<boolean>(
    () => !isDisrupted || (initialTab !== undefined && initialTab !== 'overview')
  );
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
    if (initialTab && initialTab !== 'overview') {
      setShowMoreDetails(true);
    } else {
      setShowMoreDetails(!isDisrupted);
    }
  }, [initialTab, bout.id, isDisrupted]);

  const assessment = useMemo(() => evaluateCompensation(bout), [bout]);
  const severity = getDisruptionSeverity(bout);

  const handleGenerateGamePlan = async () => {
    setIsGeneratingPlan(true);
    setPlanError(null);
    setShowMoreDetails(true);
    setActiveTab('game_plan');
    try {
      const [altRes, hotelRes] = await Promise.all([
        fetchLiveAlternateFlights(bout),
        fetchLiveNearbyHotels(bout),
      ]);
      const plan = await generateGamePlanApi({
        bout,
        assessment,
        alternateFlights: altRes.options,
        nearbyHotels: hotelRes.hotels,
        rebookSource: altRes.source,
        hotelsSource: hotelRes.source,
        rebookCheckedAt: altRes.checkedAt,
        hotelsCheckedAt: hotelRes.checkedAt,
      });
      triggerHaptic('success');
      onUpdateBout(
        {
          ...bout,
          gamePlan: plan,
          updatedAt: new Date().toISOString(),
        },
        'Your plan is ready. Review your steps below.'
      );
    } catch (err) {
      setPlanError(toUserErrorMessage(err));
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const handleSelectRebookOption = (opt: AlternateFlight) => {
    if (!bout.gamePlan) return;
    triggerHaptic('success');
    onUpdateBout(
      {
        ...bout,
        gamePlan: {
          ...bout.gamePlan,
          selectedRebookId: opt.id,
        },
        updatedAt: new Date().toISOString(),
      },
      `Saved ${opt.flightNumber} as your backup flight choice.`,
      {
        undoLabel: t.actions.undo,
        celebrationTitle: t.celebration.rebookedTitle,
        celebrationSubtitle: `${opt.flightNumber} · ${opt.airline} (${formatAirportLocalTime(opt.departureTime, bout.origin)})`,
      }
    );
  };

  const handleToggleChecklist = (stepId: string) => {
    onUpdateBout({
      ...bout,
      checklistState: {
        ...bout.checklistState,
        [stepId]: !bout.checklistState[stepId],
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateClaim = (claim: ClaimRecord, toastMessage?: string) => {
    const statusChanged = claim.status !== bout.claim.status;
    if (statusChanged || claim.letterBody !== bout.claim.letterBody) {
      triggerHaptic('success');
    }
    onUpdateBout(
      {
        ...bout,
        claim,
        updatedAt: new Date().toISOString(),
      },
      toastMessage,
      statusChanged ? { undoLabel: t.actions.undo } : undefined
    );
  };

  const handleAddReceipt = (receipt: Receipt) => {
    triggerHaptic('success');
    onUpdateBout(
      {
        ...bout,
        receipts: [receipt, ...bout.receipts],
        updatedAt: new Date().toISOString(),
      },
      'Receipt saved to your trip list.',
      {
        undoLabel: t.actions.undo,
        celebrationTitle: t.celebration.savedReceiptTitle,
        celebrationSubtitle: `${receipt.currency} ${receipt.amount.toFixed(2)} · ${receipt.description}`,
      }
    );
  };

  const handleDeleteReceipt = (receiptId: string) => {
    triggerHaptic('light');
    onUpdateBout(
      {
        ...bout,
        receipts: bout.receipts.filter((r) => r.id !== receiptId),
        updatedAt: new Date().toISOString(),
      },
      'Receipt removed.',
      { undoLabel: t.actions.undo }
    );
  };

  const receiptTotal = bout.receipts.reduce((sum, r) => sum + r.amount, 0);
  const terminal = bout.terminal || bout.flightDataMeta?.terminal || '';
  const gate = bout.gate && bout.gate !== 'To be announced' ? bout.gate : '';

  const effectiveDelay =
    typeof bout.arrivalDelayMinutes === 'number' && bout.arrivalDelayMinutes > 0
      ? bout.arrivalDelayMinutes
      : bout.delayMinutes;

  const calmHeadline =
    bout.status === 'canceled'
      ? t.calmMode.calmHeadlineCanceled
      : bout.status === 'diverted'
        ? t.calmMode.calmHeadlineDiverted
        : bout.missedConnection
          ? t.calmMode.calmHeadlineMissed
          : t.calmMode.calmHeadlineDelayed;

  const statusExplanation =
    bout.status === 'on_time'
      ? COPY.banners.onTime
      : bout.status === 'canceled'
        ? COPY.banners.canceled
        : bout.status === 'diverted'
          ? COPY.banners.diverted
          : bout.missedConnection
            ? COPY.banners.missedConnection
            : COPY.banners.delayed(
                formatMinutesAsDuration(effectiveDelay),
                COPY.reasonLabels[bout.reason]
              );

  const overviewReadAloudText = [
    `Trip summary for ${bout.airline} flight ${bout.flightNumber} on ${formatPlainDate(bout.date)}.`,
    `From ${bout.origin.city} to ${bout.destination.city}.`,
    `Current status: ${COPY.statusLabels[bout.status]}.`,
    statusExplanation,
    assessment.amount > 0
      ? `You may be owed about ${assessment.currency} ${assessment.amount} under ${assessment.regulation}.`
      : assessment.reasoning,
    COPY.brand.disclaimer,
  ].join(' ');

  const inCalmOverview = isDisrupted && !showMoreDetails;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5">
      {/* Top Flight Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.nav.backToTrips}</span>
          </button>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--fc-text)]">
              {bout.origin.city} ({bout.origin.iata}) → {bout.destination.city} (
              {bout.destination.iata})
            </h1>
            <span className="text-base font-medium text-[var(--fc-muted)]">
              {bout.airline} ·{' '}
              <span className="font-mono font-bold text-[var(--fc-primary)]">
                {bout.flightNumber}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--fc-muted)]">
            <span>{formatPlainDate(bout.date)}</span>
            <span aria-hidden="true">·</span>
            <span>
              Scheduled {formatAirportLocalTime(bout.scheduledDeparture, bout.origin)}
            </span>
            {bout.bookingReference && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Booking code:{' '}
                  <span className="font-mono font-semibold text-[var(--fc-text)]">
                    {bout.bookingReference}
                  </span>
                </span>
              </>
            )}
            {isOffline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-bold text-[var(--fc-warning)]">
                  <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.offline.badge}</span>
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onEditBout}
          className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Pencil className="w-4 h-4" />
          <span>Edit trip</span>
        </button>
      </div>

      {/* CALM MODE: Disrupted flight defaults to ONE large status card + THREE big next-step buttons */}
      {inCalmOverview ? (
        <section
          aria-label={t.calmMode.badge}
          className="space-y-5"
        >
          {/* ONE large calm status card */}
          <div className="bg-[var(--fc-surface)] border-2 border-[var(--fc-border)] rounded-3xl p-5 sm:p-7 space-y-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusIndicator
                  status={bout.status}
                  delayMinutes={effectiveDelay}
                />
                <DataSourceBadge
                  meta={bout.flightDataMeta}
                  isSample={bout.isSample}
                />
                {isOffline && (
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--fc-warning-bg)] border border-[var(--fc-warning-border)] text-xs font-bold text-[var(--fc-warning)] inline-flex items-center gap-1">
                    <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.offline.badge}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!bout.isSample && onRefreshFlightStatus && (
                  <button
                    type="button"
                    disabled={isRefreshing}
                    onClick={() => {
                      triggerHaptic('light');
                      onRefreshFlightStatus();
                    }}
                    className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-sm font-bold text-[var(--fc-text)] inline-flex items-center gap-2"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{COPY.dataSources.checkAgainButton}</span>
                  </button>
                )}
                <ReadAloudButton
                  speechId={`calm-${bout.id}`}
                  text={overviewReadAloudText}
                />
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)] leading-snug">
                {calmHeadline}
              </h2>
              <p className="text-base text-[var(--fc-muted)] leading-relaxed">
                {statusExplanation}
              </p>
            </div>

            {/* Trip Tracker inside the large calm status card */}
            <TripTracker bout={bout} />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="p-4 rounded-2xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]">
                <div className="text-xs font-medium text-[var(--fc-muted)]">
                  Departure &amp; Gate
                </div>
                <div className="text-lg font-bold text-[var(--fc-text)] mt-0.5">
                  {formatAirportLocalTime(
                    bout.newDeparture || bout.scheduledDeparture,
                    bout.origin
                  )}
                </div>
                <div className="text-sm text-[var(--fc-muted)] mt-0.5">
                  {terminal || gate
                    ? `${terminal ? `Terminal ${terminal}` : 'Terminal TBA'}${
                        gate ? ` · Gate ${gate}` : ''
                      }`
                    : 'Gate not posted yet'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]">
                <div className="text-xs font-medium text-[var(--fc-muted)]">
                  {COPY.gamePlan.owedTitle}
                </div>
                <div
                  className={`text-lg font-bold mt-0.5 ${
                    assessment.amount > 0
                      ? 'text-[var(--fc-success)]'
                      : 'text-[var(--fc-text)]'
                  }`}
                >
                  {assessment.amount > 0
                    ? `${assessment.currency} ${assessment.amount.toLocaleString()} est.`
                    : 'Free care & rebooking'}
                </div>
                <div className="text-sm text-[var(--fc-muted)] mt-0.5">
                  {assessment.regulation}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]">
                <div className="text-xs font-medium text-[var(--fc-muted)]">
                  Airline request
                </div>
                <div className="mt-1">
                  <ClaimStatusText status={bout.claim.status} />
                </div>
                <div className="text-sm text-[var(--fc-muted)] mt-0.5">
                  {bout.receipts.length > 0
                    ? `${bout.receipts.length} saved receipt${
                        bout.receipts.length === 1 ? '' : 's'
                      }`
                    : 'Save food or taxi receipts'}
                </div>
              </div>
            </div>
          </div>

          {/* THREE big next-step buttons */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                if (bout.gamePlan) {
                  setShowMoreDetails(true);
                  setActiveTab('game_plan');
                } else {
                  void handleGenerateGamePlan();
                }
              }}
              className="min-h-[112px] p-5 rounded-2xl bg-[var(--fc-primary)] hover:opacity-95 text-[var(--fc-primary-fg)] text-left flex flex-col justify-between gap-3 shadow-md transition-opacity"
            >
              <div className="flex items-center justify-between gap-2">
                <Plane className="w-6 h-6 shrink-0" aria-hidden="true" />
                <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xl font-bold leading-snug">
                  {t.calmMode.stepFlightsTitle}
                </div>
                <p className="text-sm opacity-90 mt-1 leading-snug">
                  {t.calmMode.stepFlightsDetail}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowMoreDetails(true);
                setActiveTab('killing_time');
              }}
              className="min-h-[112px] p-5 rounded-2xl bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] border-2 border-[var(--fc-border)] text-[var(--fc-text)] text-left flex flex-col justify-between gap-3 shadow-sm transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <Compass
                  className="w-6 h-6 text-[var(--fc-primary)] shrink-0"
                  aria-hidden="true"
                />
                <ArrowRight
                  className="w-5 h-5 text-[var(--fc-primary)] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div>
                <div className="text-xl font-bold leading-snug">
                  {t.calmMode.stepNearbyTitle}
                </div>
                <p className="text-sm text-[var(--fc-muted)] mt-1 leading-snug">
                  {t.calmMode.stepNearbyDetail}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowMoreDetails(true);
                setActiveTab('help');
              }}
              className="min-h-[112px] p-5 rounded-2xl bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] border-2 border-[var(--fc-border)] text-[var(--fc-text)] text-left flex flex-col justify-between gap-3 shadow-sm transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <HelpCircle
                  className="w-6 h-6 text-[var(--fc-primary)] shrink-0"
                  aria-hidden="true"
                />
                <ArrowRight
                  className="w-5 h-5 text-[var(--fc-primary)] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div>
                <div className="text-xl font-bold leading-snug">
                  {t.calmMode.stepHelpTitle}
                </div>
                <p className="text-sm text-[var(--fc-muted)] mt-1 leading-snug">
                  {t.calmMode.stepHelpDetail}
                </p>
              </div>
            </button>
          </div>

          {/* Rebook me + See more action row */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {onRebookMe && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  onRebookMe();
                }}
                className="min-h-[52px] px-6 py-3 rounded-xl bg-[var(--fc-accent)] hover:opacity-90 text-[var(--fc-accent-fg)] text-base font-bold inline-flex items-center gap-2 shadow-sm"
              >
                <Plane className="w-5 h-5" aria-hidden="true" />
                <span>Rebook me</span>
              </button>
            )}
            <button
              type="button"
              aria-expanded={false}
              onClick={() => {
                triggerHaptic('light');
                setShowMoreDetails(true);
              }}
              className="min-h-[52px] px-6 py-3 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-base font-bold text-[var(--fc-text)] inline-flex items-center gap-2 shadow-sm"
            >
              <span>{t.calmMode.seeMore}</span>
              <ChevronDown className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <>
          {isDisrupted && (
            <div className="flex justify-end">
              <button
                type="button"
                aria-expanded={true}
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab('overview');
                  setShowMoreDetails(false);
                }}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-2"
              >
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
                <span>{t.calmMode.showLess}</span>
              </button>
            </div>
          )}

          {/* Flight Status Banner + Dotted Trip Tracker */}
          <DepartureBoardBanner
            bout={bout}
            severity={severity}
            isRefreshing={isRefreshing}
            cooldownUntilMs={cooldownUntilMs}
            quotaPausedNotice={quotaPausedNotice}
            onRefreshFlightStatus={onRefreshFlightStatus}
            onSummonOpponent={onSummonOpponent}
          />

          <TripTracker bout={bout} />

          {/* Trip Tabs */}
          <div
            className="flex items-center gap-1.5 p-1.5 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-x-auto shadow-sm"
            role="tablist"
            aria-label="Trip sections"
          >
            {(
              [
                ['overview', COPY.tripTabs.overview],
                ['navigation', 'Route & terminals'],
                ['game_plan', COPY.tripTabs.game_plan],
                ['killing_time', COPY.tripTabs.killing_time],
                ['help', COPY.tripTabs.help],
                ['claim', COPY.tripTabs.claim],
                ['receipts', `${COPY.tripTabs.receipts} (${bout.receipts.length})`],
              ] as [BoutTab, string][]
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={activeTab === tabKey}
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab(tabKey);
                }}
                className={`min-h-[48px] px-4 py-2 text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tabKey
                    ? 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)]'
                    : 'text-[var(--fc-muted)] hover:bg-[var(--fc-surface-alt)] hover:text-[var(--fc-text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Main Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div
              className={
                activeTab === 'help' ||
                activeTab === 'killing_time' ||
                activeTab === 'navigation'
                  ? 'lg:col-span-12'
                  : 'lg:col-span-7 xl:col-span-8'
              }
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: reducedMotion ? 0.16 : 0.22, ease: FC_EASE }}
                >
                  {activeTab === 'overview' && (
                    <div className="space-y-6">
                      {/* Trip Summary Card */}
                      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-hidden shadow-sm">
                        <div className="px-5 py-3.5 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[var(--fc-primary)]">
                              Trip summary — {bout.flightNumber}
                            </span>
                            <DataSourceBadge
                              meta={bout.flightDataMeta}
                              isSample={bout.isSample}
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusIndicator
                              status={bout.status}
                              delayMinutes={bout.delayMinutes}
                            />
                            <ReadAloudButton
                              speechId={`trip-overview-${bout.id}`}
                              text={overviewReadAloudText}
                            />
                          </div>
                        </div>

                        <div className="p-5 sm:p-6 space-y-5">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div>
                              <div className="text-xs font-medium text-[var(--fc-muted)]">
                                Flying from
                              </div>
                              <div className="font-mono text-lg font-bold text-[var(--fc-text)]">
                                {bout.origin.iata}
                              </div>
                              <div className="text-sm text-[var(--fc-muted)] truncate">
                                {bout.origin.city}
                              </div>
                              {(terminal || gate) && (
                                <div className="text-xs text-[var(--fc-muted)] mt-0.5">
                                  {terminal ? `Terminal ${terminal}` : ''}
                                  {terminal && gate ? ' · ' : ''}
                                  {gate ? `Gate ${gate}` : ''}
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="text-xs font-medium text-[var(--fc-muted)]">
                                Flying to
                              </div>
                              <div className="font-mono text-lg font-bold text-[var(--fc-text)]">
                                {bout.destination.iata}
                              </div>
                              <div className="text-sm text-[var(--fc-muted)] truncate">
                                {bout.destination.city}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs font-medium text-[var(--fc-muted)]">
                                Flight distance
                              </div>
                              <div className="font-mono text-lg font-bold text-[var(--fc-text)] tabular-nums">
                                {assessment.distanceKm.toLocaleString()} km
                              </div>
                              <div className="text-sm text-[var(--fc-muted)]">
                                {bout.passengers}{' '}
                                {bout.passengers === 1 ? 'traveler' : 'travelers'}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs font-medium text-[var(--fc-muted)]">
                                Airline request
                              </div>
                              <div className="mt-1">
                                <ClaimStatusText status={bout.claim.status} />
                              </div>
                              <div className="text-sm text-[var(--fc-muted)] mt-0.5">
                                {bout.receipts.length > 0
                                  ? `${bout.receipts[0].currency} ${receiptTotal.toFixed(2)} saved`
                                  : 'No receipts yet'}
                              </div>
                            </div>
                          </div>

                          <div className="ticket-divider pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1.5">
                              <div className="text-sm font-semibold text-[var(--fc-muted)]">
                                {assessment.regulation}
                              </div>
                              <div
                                className={`font-mono text-2xl font-bold tabular-nums ${
                                  assessment.amount > 0
                                    ? 'text-[var(--fc-success)]'
                                    : 'text-[var(--fc-text)]'
                                }`}
                              >
                                {assessment.amount > 0
                                  ? `${assessment.currency} ${assessment.amount.toLocaleString()} estimated`
                                  : bout.status === 'on_time'
                                    ? 'Flight is on time'
                                    : 'Refund, meals, or hotel'}
                              </div>
                              <p className="text-sm text-[var(--fc-muted)] max-w-xl">
                                {COPY.gamePlan.owedPlainExplain}
                              </p>
                              <p className="text-xs text-[var(--fc-muted)] max-w-xl">
                                {assessment.disclaimer}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                              {isDisrupted && onRebookMe && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('medium');
                                    onRebookMe();
                                  }}
                                  className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-accent)] hover:opacity-90 text-[var(--fc-accent-fg)] rounded-xl text-base font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                                >
                                  <Plane className="w-5 h-5" aria-hidden="true" />
                                  <span>Rebook me</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (bout.gamePlan) {
                                    setActiveTab('game_plan');
                                  } else {
                                    void handleGenerateGamePlan();
                                  }
                                }}
                                className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-base font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                              >
                                <span>
                                  {bout.gamePlan
                                    ? `Open ${COPY.tripTabs.game_plan}`
                                    : COPY.gamePlan.generateButton}
                                </span>
                                <ArrowRight className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </section>

                      {/* Call or message a family member / friend */}
                      <EmergencyContactCard
                        bout={bout}
                        settings={settings}
                        onUpdateSettings={onUpdateSettings}
                        onToast={onNotifyToast}
                      />
                    </div>
                  )}

                  {activeTab === 'navigation' && (
                    <FlightNavigationBoard
                      plan={navPlan}
                      previewStage={navPreviewStage}
                      onChangePreviewStage={setNavPreviewStage}
                      onCheckLiveStatus={
                        !bout.isSample && onRefreshFlightStatus
                          ? onRefreshFlightStatus
                          : undefined
                      }
                      isCheckingLive={isRefreshing}
                      onShareRouteText={() =>
                        onNotifyToast('Route and terminal guide copied!')
                      }
                    />
                  )}

                  {activeTab === 'game_plan' && (
                    <GamePlanPanel
                      bout={bout}
                      assessment={assessment}
                      isLoading={isGeneratingPlan}
                      error={planError}
                      onGenerate={handleGenerateGamePlan}
                      onToggleChecklist={handleToggleChecklist}
                      onSelectRebookOption={handleSelectRebookOption}
                    />
                  )}

                  {activeTab === 'killing_time' && (
                    <KillingTimePanel
                      bout={bout}
                      onUpdateBout={onUpdateBout}
                      onNotifyToast={onNotifyToast}
                    />
                  )}

                  {activeTab === 'help' && (
                    <GeraldChatPanel
                      bout={bout}
                      assessment={assessment}
                      messages={chatMessages}
                      onUpdateMessages={onUpdateMessages}
                    />
                  )}

                  {activeTab === 'claim' && (
                    <ClaimPanel
                      bout={bout}
                      assessment={assessment}
                      onUpdateClaim={handleUpdateClaim}
                      onNotifyToast={onNotifyToast}
                    />
                  )}

                  {activeTab === 'receipts' && (
                    <ReceiptsPanel
                      receipts={bout.receipts}
                      defaultCurrency={assessment.currency}
                      onAddReceipt={handleAddReceipt}
                      onDeleteReceipt={handleDeleteReceipt}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Persistent Help Side Column on Desktop when on non-Help/Things-nearby/Navigation tabs */}
            {activeTab !== 'help' &&
              activeTab !== 'killing_time' &&
              activeTab !== 'navigation' && (
              <div className="hidden lg:block lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
                <GeraldChatPanel
                  bout={bout}
                  assessment={assessment}
                  messages={chatMessages}
                  onUpdateMessages={onUpdateMessages}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
