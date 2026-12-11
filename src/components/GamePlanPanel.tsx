import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  BedDouble,
  Check,
  CheckSquare,
  ChevronDown,
  Coffee,
  ExternalLink,
  HelpCircle,
  Loader2,
  MapPin,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Square,
  Star,
} from 'lucide-react';
import { COPY } from '../lib/copy';
import { formatPlainTime } from '../lib/dateFormat';
import { triggerHaptic } from '../lib/haptics';
import { useI18n } from '../lib/i18n';
import { rankRebookOptionsBySlider } from '../lib/rebookRanking';
import { formatMinutesAsDuration } from '../lib/rulesEngine';
import {
  AlternateFlight,
  Bout,
  CompensationAssessment,
  GamePlan,
  HotelOption,
} from '../types/flightClub';
import { DataSourceBadge } from './DataSourceBadge';
import { GeraldMascot } from './GeraldMascot';
import { ReadAloudButton } from './ReadAloudButton';
import { FlightListSkeleton } from './SkeletonCards';

interface GamePlanPanelProps {
  bout: Bout;
  assessment: CompensationAssessment;
  isLoading: boolean;
  error: string | null;
  onGenerate: () => void;
  onToggleChecklist: (stepId: string) => void;
  onSelectRebookOption?: (option: AlternateFlight) => void;
}

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

function getFallbackFlightSearchUrl(
  opt: AlternateFlight,
  originIata: string,
  destIata: string,
  date: string
): string {
  const from = opt.departureAirportIata || originIata;
  const to = opt.arrivalAirportIata || destIata;
  const q = encodeURIComponent(
    `${opt.airline} ${opt.flightNumber} flight from ${from} to ${to} ${date}`
  );
  return `https://www.google.com/search?q=${q}`;
}

function getFallbackHotelSearchUrl(hotel: HotelOption, city: string): string {
  if (getSafeExternalUrl(hotel.checkPriceUrl))
    return getSafeExternalUrl(hotel.checkPriceUrl)!;
  if (getSafeExternalUrl(hotel.googleMapsUri))
    return getSafeExternalUrl(hotel.googleMapsUri)!;
  return `https://www.google.com/travel/hotels?q=${encodeURIComponent(`${hotel.name} ${city}`)}`;
}

export const GamePlanPanel: React.FC<GamePlanPanelProps> = ({
  bout,
  assessment,
  isLoading,
  error,
  onGenerate,
  onToggleChecklist,
  onSelectRebookOption,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const { t } = useI18n();
  // 0 = Cheapest, 50 = Balanced, 100 = Calmest
  const [calmWeight, setCalmWeight] = useState<number>(75);
  const [openWhyIds, setOpenWhyIds] = useState<Record<string, boolean>>({});
  const [openPriceIds, setOpenPriceIds] = useState<Record<string, boolean>>({});
  const [loadingIndex, setLoadingIndex] = useState(0);
  const lastBucketRef = useRef<number>(Math.round(75 / 25));

  useEffect(() => {
    if (!isLoading) return;
    const timer = window.setInterval(() => {
      setLoadingIndex((prev) => prev + 1);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isLoading]);

  const gamePlan: GamePlan | null = bout.gamePlan;

  const rankedOptions = useMemo(() => {
    if (!gamePlan?.rebookOptions) return [];
    return rankRebookOptionsBySlider(gamePlan.rebookOptions, calmWeight, {
      originalAirline: bout.airline,
      regulation: assessment.regulation,
      currency: assessment.currency,
    });
  }, [gamePlan, calmWeight, bout.airline, assessment.regulation, assessment.currency]);

  const handleSliderChange = (nextVal: number) => {
    setCalmWeight(nextVal);
    const bucket = Math.round(nextVal / 25);
    if (bucket !== lastBucketRef.current) {
      lastBucketRef.current = bucket;
      triggerHaptic('light');
    }
  };

  const toggleWhy = (id: string) => {
    triggerHaptic('light');
    setOpenWhyIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const togglePrice = (id: string) => {
    triggerHaptic('light');
    setOpenPriceIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const sliderMoodLabel =
    calmWeight <= 25
      ? t.slider.cheapest
      : calmWeight >= 75
        ? t.slider.calmest
        : t.slider.balanced;

  const owedColor =
    assessment.eligible === 'yes'
      ? 'text-[var(--fc-success)]'
      : assessment.eligible === 'maybe'
        ? 'text-[var(--fc-warning)]'
        : 'text-[var(--fc-muted)]';

  const confidenceColor =
    assessment.confidence === 'High'
      ? 'text-[var(--fc-success)]'
      : assessment.confidence === 'Medium'
        ? 'text-[var(--fc-warning)]'
        : 'text-[var(--fc-muted)]';

  const moneySpeechText = [
    `${COPY.gamePlan.owedTitle}.`,
    assessment.amount > 0
      ? `Estimated amount: ${assessment.currency} ${assessment.amount}.`
      : '',
    `${COPY.eligibilityLabels[assessment.eligible]}. ${COPY.confidenceLabels[assessment.confidence]}.`,
    assessment.reasoning,
    gamePlan?.compensationReasoning || '',
    assessment.dutyOfCare.length > 0
      ? `What the airline should give you right now: ${assessment.dutyOfCare.join(' ')}`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const stepsSpeechText = gamePlan?.doThisNow
    ? gamePlan.doThisNow
        .map((item, idx) => `Step ${idx + 1}: ${item.step}. ${item.detail}`)
        .join(' ')
    : '';

  return (
    <div className="space-y-6">
      {/* 1. Money you may be owed */}
      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--fc-muted)]">
              <ShieldCheck
                className="w-4 h-4 text-[var(--fc-success)] shrink-0"
                aria-hidden="true"
              />
              <span className="font-medium">{assessment.regulation}</span>
              <span aria-hidden="true">·</span>
              <span>
                Flight distance: {assessment.distanceKm.toLocaleString()} km
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
              {COPY.gamePlan.owedTitle}
            </h2>
            <p className="text-sm text-[var(--fc-muted)]">
              {COPY.gamePlan.owedPlainExplain}
            </p>
          </div>

          <div className="sm:text-right shrink-0">
            <div className={`text-2xl sm:text-3xl font-bold ${owedColor}`}>
              {assessment.amount > 0
                ? `${assessment.currency} ${assessment.amount.toLocaleString()}`
                : bout.status === 'on_time'
                  ? `${assessment.currency} 0`
                  : 'Refund or care'}
            </div>
            <div className="text-sm text-[var(--fc-text)] mt-1 space-y-0.5">
              <div>
                <span className="font-bold">
                  {COPY.eligibilityLabels[assessment.eligible]}
                </span>
              </div>
              <div className={`font-medium ${confidenceColor}`}>
                {COPY.confidenceLabels[assessment.confidence]}
              </div>
              {assessment.amountPerPassenger > 0 && bout.passengers > 1 && (
                <div className="text-xs text-[var(--fc-muted)]">
                  ({assessment.currency} {assessment.amountPerPassenger} per person for{' '}
                  {bout.passengers} travelers)
                </div>
              )}
            </div>
          </div>
        </div>

        <p className="text-base text-[var(--fc-text)] leading-relaxed">
          {assessment.reasoning}
        </p>

        {gamePlan?.compensationReasoning && (
          <div className="p-4 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)] leading-relaxed">
            <div className="text-xs font-bold text-[var(--fc-success)] mb-1">
              Summary for your trip
            </div>
            {gamePlan.compensationReasoning}
          </div>
        )}

        {assessment.dutyOfCare.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-sm font-bold text-[var(--fc-text)]">
              Free care the airline should give you while you wait
            </div>
            <ul className="space-y-1.5 text-sm text-[var(--fc-muted)] list-disc pl-5">
              {assessment.dutyOfCare.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <ReadAloudButton
            speechId={`owed-${bout.id}`}
            text={moneySpeechText}
          />
        </div>

        <div className="ticket-divider pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[var(--fc-muted)]">
          <div>
            <span className="font-bold text-[var(--fc-text)]">
              Time limit:{' '}
            </span>
            {assessment.deadline}
          </div>
          <div>
            <span className="font-bold text-[var(--fc-text)]">
              Please note:{' '}
            </span>
            {assessment.disclaimer}
          </div>
        </div>
      </section>

      {/* Generate / Refresh Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:px-6 shadow-sm">
        <div className="space-y-1">
          <div className="text-base font-bold text-[var(--fc-text)]">
            {gamePlan
              ? COPY.gamePlan.title
              : 'Get your step-by-step plan and other flights'}
          </div>
          <div className="text-sm text-[var(--fc-muted)]">
            {gamePlan
              ? `Updated at ${new Date(gamePlan.generatedAt).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                })}`
              : COPY.gamePlan.emptyPrompt}
          </div>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={onGenerate}
          className="min-h-[48px] px-5 py-3 bg-[var(--fc-primary)] hover:opacity-90 disabled:opacity-60 text-[var(--fc-primary-fg)] rounded-xl text-base font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Working...</span>
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>
                {gamePlan
                  ? COPY.gamePlan.refreshButton
                  : COPY.gamePlan.generateButton}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Loading State: Shimmering Skeleton Cards + Helpful Tip (no logo wiggle) */}
      {isLoading && (
        <div className="space-y-4">
          <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-5 shadow-sm">
            <GeraldMascot size="md" mood="onHold" />
            <div className="space-y-1.5 text-center sm:text-left">
              <div className="text-base font-bold text-[var(--fc-text)]">
                {COPY.loading[loadingIndex % COPY.loading.length]}
              </div>
              <div className="text-sm text-[var(--fc-primary)]">
                Helpful tip: {COPY.rules[loadingIndex % COPY.rules.length]}
              </div>
            </div>
          </div>

          <FlightListSkeleton
            count={3}
            label={COPY.loading[loadingIndex % COPY.loading.length]}
          />
        </div>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <div
          role="alert"
          className="bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="text-base text-[var(--fc-danger)] font-medium">
            {error}
          </div>
          <button
            type="button"
            onClick={onGenerate}
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface)] border border-[var(--fc-danger-border)] text-[var(--fc-danger)] text-sm font-semibold rounded-xl shrink-0"
          >
            {t.actions.tryAgain}
          </button>
        </div>
      )}

      {gamePlan && !isLoading && (
        <>
          {/* 2. Your steps Checklist */}
          <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-[var(--fc-text)]">
                  {COPY.gamePlan.stepsTitle}
                </h3>
                <p className="text-sm text-[var(--fc-muted)]">
                  {COPY.gamePlan.stepsSubtitle}
                </p>
              </div>
              {stepsSpeechText && (
                <ReadAloudButton
                  speechId={`steps-${bout.id}`}
                  text={stepsSpeechText}
                  label="Read steps aloud"
                />
              )}
            </div>

            <div className="divide-y divide-[var(--fc-border)]">
              {gamePlan.doThisNow.map((item) => {
                const checked = Boolean(bout.checklistState[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleChecklist(item.id);
                    }}
                    className="w-full py-3.5 text-left flex items-start gap-3.5 hover:bg-[var(--fc-surface-alt)] rounded-xl px-2.5 -mx-2.5 transition-colors min-h-[48px]"
                  >
                    <span className="mt-0.5 shrink-0">
                      {checked ? (
                        <CheckSquare
                          className="w-6 h-6 text-[var(--fc-success)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="w-6 h-6 text-[var(--fc-muted)]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-base font-bold ${
                            checked
                              ? 'line-through text-[var(--fc-muted)]'
                              : 'text-[var(--fc-text)]'
                          }`}
                        >
                          {item.step}
                        </span>
                        <span className="text-xs font-medium text-[var(--fc-muted)]">
                          ({item.timeframe})
                        </span>
                        {item.urgent && !checked && (
                          <span className="text-xs font-bold text-[var(--fc-warning)]">
                            · Important
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-sm leading-relaxed ${
                          checked
                            ? 'text-[var(--fc-muted)]'
                            : 'text-[var(--fc-text)]'
                        }`}
                      >
                        {item.detail}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Other flights you can take + SIGNATURE FEATURE: Cheapest vs. calmest slider */}
          <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-xl font-bold text-[var(--fc-text)]">
                  {COPY.gamePlan.rebookTitle}
                </h3>
                <DataSourceBadge
                  source={gamePlan.rebookSource}
                  checkedAt={gamePlan.rebookCheckedAt || gamePlan.generatedAt}
                  isSample={bout.isSample}
                />
              </div>
              <p className="text-sm text-[var(--fc-muted)]">
                {COPY.gamePlan.rebookSubtitle}
              </p>
            </div>

            {/* SIGNATURE FEATURE: Cheapest vs. calmest slider */}
            {rankedOptions.length > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label
                      htmlFor="fc-calm-slider"
                      className="text-base font-bold text-[var(--fc-text)] block"
                    >
                      {t.slider.title}
                    </label>
                    <p className="text-sm text-[var(--fc-muted)]">
                      {t.slider.subtitle}
                    </p>
                  </div>
                  <span
                    className="px-3 py-1.5 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] text-sm font-bold text-[var(--fc-primary)] tabular-nums"
                    aria-live="polite"
                  >
                    {sliderMoodLabel} ({calmWeight}%)
                  </span>
                </div>

                <div className="space-y-2 pt-1">
                  <input
                    id="fc-calm-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={calmWeight}
                    aria-label={t.slider.title}
                    aria-valuetext={`${sliderMoodLabel}, ${calmWeight} out of 100`}
                    onChange={(e) => handleSliderChange(Number(e.target.value))}
                    className="w-full h-3.5 accent-[var(--fc-primary)] cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSliderChange(0)}
                      className={`min-h-[48px] px-3 py-1 rounded-lg ${
                        calmWeight <= 25
                          ? 'text-[var(--fc-primary)] font-bold underline'
                          : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                      }`}
                    >
                      {t.slider.cheapest}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSliderChange(50)}
                      className={`min-h-[48px] px-3 py-1 rounded-lg ${
                        calmWeight > 25 && calmWeight < 75
                          ? 'text-[var(--fc-primary)] font-bold underline'
                          : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                      }`}
                    >
                      {t.slider.balanced}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSliderChange(100)}
                      className={`min-h-[48px] px-3 py-1 rounded-lg ${
                        calmWeight >= 75
                          ? 'text-[var(--fc-primary)] font-bold underline'
                          : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                      }`}
                    >
                      {t.slider.calmest}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className="text-xs font-medium text-[var(--fc-muted)]">
              {COPY.gamePlan.schedulePricesNote}
            </p>

            {rankedOptions.length === 0 ? (
              <div className="py-6 flex items-center gap-4 border-t border-[var(--fc-border)]">
                <GeraldMascot size="sm" mood="weary" />
                <p className="text-sm text-[var(--fc-muted)]">
                  {COPY.gamePlan.noRebookOptions}
                </p>
              </div>
            ) : (
              <div className="space-y-3 border-t border-[var(--fc-border)] pt-4">
                {rankedOptions.map(({ option: opt, insights }, idx) => {
                  const linkUrl =
                    getSafeExternalUrl(opt.checkPriceUrl) ||
                    getFallbackFlightSearchUrl(
                      opt,
                      bout.origin.iata,
                      bout.destination.iata,
                      bout.date
                    );
                  const isWhyOpen = Boolean(openWhyIds[opt.id]);
                  const isPriceOpen = Boolean(openPriceIds[opt.id]);
                  const isSelected = gamePlan.selectedRebookId === opt.id;
                  const calmTone =
                    insights.calmScore >= 80
                      ? 'text-[var(--fc-success)] bg-[var(--fc-success-bg)] border-[var(--fc-success-border)]'
                      : insights.calmScore >= 60
                        ? 'text-[var(--fc-primary)] bg-[var(--fc-tint-bg)] border-[var(--fc-tint-border)]'
                        : 'text-[var(--fc-warning)] bg-[var(--fc-warning-bg)] border-[var(--fc-warning-border)]';

                  return (
                    <motion.article
                      key={opt.id}
                      layout={!reducedMotion}
                      transition={
                        reducedMotion
                          ? { duration: 0.1 }
                          : { type: 'spring', stiffness: 320, damping: 28 }
                      }
                      className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
                        isSelected
                          ? 'bg-[var(--fc-tint-bg)] border-2 border-[var(--fc-primary)]'
                          : 'bg-[var(--fc-surface-alt)]/50 border-[var(--fc-border)]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--fc-muted)]">
                            <span className="font-mono font-bold text-[var(--fc-text)]">
                              #{idx + 1}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[var(--fc-text)]">
                              {opt.flightNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{opt.airline}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[var(--fc-primary)]">
                              {insights.estimatedOutOfPocketLabel}
                            </span>
                          </div>

                          <div className="text-lg font-bold text-[var(--fc-text)]">
                            {formatPlainTime(opt.departureTime)} to{' '}
                            {formatPlainTime(opt.arrivalTime)}
                            <span className="text-sm font-normal text-[var(--fc-muted)] ml-2.5">
                              ({formatMinutesAsDuration(opt.durationMinutes)} ·{' '}
                              {opt.stops === 0
                                ? 'Direct flight'
                                : `${opt.stops} stop${
                                    opt.stopAirports.length > 0
                                      ? ` in ${opt.stopAirports.join(', ')}`
                                      : ''
                                  }`}
                              )
                            </span>
                          </div>

                          {/* One plain-language reason */}
                          <p className="text-base font-medium text-[var(--fc-text)]">
                            {insights.calmReason}
                          </p>

                          {opt.isNearbyAirport && opt.departureAirportIata && (
                            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--fc-warning)]">
                              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>
                                Departs from {opt.departureAirportIata} instead of{' '}
                                {bout.origin.iata}
                              </span>
                            </p>
                          )}
                        </div>

                        {/* Calm score badge */}
                        <div
                          className={`px-3.5 py-2 rounded-xl border text-sm font-bold shrink-0 self-start ${calmTone}`}
                        >
                          {t.slider.calmScoreLabel}:{' '}
                          <span className="font-mono tabular-nums">
                            {insights.calmScore}/100
                          </span>
                        </div>
                      </div>

                      {/* Trust buttons: Why this option? + Price breakdown + Save choice + Check live seats */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          aria-expanded={isWhyOpen}
                          onClick={() => toggleWhy(opt.id)}
                          className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
                        >
                          <HelpCircle className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                          <span>{t.slider.whyOptionButton}</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              isWhyOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          aria-expanded={isPriceOpen}
                          onClick={() => togglePrice(opt.id)}
                          className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
                        >
                          <Receipt className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                          <span>{t.slider.priceBreakdownButton}</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              isPriceOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        {onSelectRebookOption && (
                          <button
                            type="button"
                            onClick={() => onSelectRebookOption(opt)}
                            className={`min-h-[48px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-1.5 transition-colors ${
                              isSelected
                                ? 'bg-[var(--fc-success)] text-white'
                                : 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)] hover:opacity-90'
                            }`}
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {isSelected
                                ? t.slider.chosenFlightLabel
                                : t.slider.chooseFlightButton}
                            </span>
                          </button>
                        )}

                        <a
                          href={linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-tint-bg)] text-sm font-bold text-[var(--fc-primary)] inline-flex items-center gap-1.5 whitespace-nowrap ml-auto"
                        >
                          <span>Check seats &amp; fare</span>
                          <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        </a>
                      </div>

                      {isWhyOpen && (
                        <div className="p-3.5 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] text-sm text-[var(--fc-text)] leading-relaxed space-y-1">
                          <div className="font-bold text-[var(--fc-primary)]">
                            {t.slider.whyOptionButton}
                          </div>
                          <p>{insights.whyThisOption}</p>
                          <p className="text-[var(--fc-muted)]">{opt.rationale}</p>
                        </div>
                      )}

                      {isPriceOpen && (
                        <div className="p-3.5 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] text-sm space-y-2">
                          <div className="font-bold text-[var(--fc-text)]">
                            {t.slider.priceBreakdownButton}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <div className="text-xs font-semibold text-[var(--fc-muted)]">
                                {insights.priceBreakdown.deskRebookTitle}
                              </div>
                              <div className="font-bold text-[var(--fc-success)]">
                                {insights.priceBreakdown.deskRebookValue}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-[var(--fc-muted)]">
                                {insights.priceBreakdown.separateTicketTitle}
                              </div>
                              <div className="font-semibold text-[var(--fc-text)]">
                                {insights.priceBreakdown.separateTicketValue}
                              </div>
                            </div>
                          </div>
                          <p className="text-xs text-[var(--fc-muted)]">
                            {insights.priceBreakdown.extrasNote}{' '}
                            {insights.priceBreakdown.ruleProtectionNote}
                          </p>
                        </div>
                      )}
                    </motion.article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. Places to stay nearby + Food & Rest */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-3.5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BedDouble
                    className="w-5 h-5 text-[var(--fc-primary)]"
                    aria-hidden="true"
                  />
                  <h3 className="text-lg font-bold text-[var(--fc-text)]">
                    {COPY.gamePlan.staysTitle}
                  </h3>
                </div>
                <DataSourceBadge
                  source={gamePlan.hotelsSource}
                  checkedAt={gamePlan.hotelsCheckedAt || gamePlan.generatedAt}
                  isSample={bout.isSample}
                  compact
                />
              </div>

              <div className="divide-y divide-[var(--fc-border)]">
                {gamePlan.hotels.map((hotel) => {
                  const hotelUrl = getFallbackHotelSearchUrl(
                    hotel,
                    bout.origin.city
                  );
                  const hotelWhyKey = `hotel-why-${hotel.id}`;
                  const hotelPriceKey = `hotel-price-${hotel.id}`;
                  return (
                    <div
                      key={hotel.id}
                      className="py-4 first:pt-0 last:pb-0 space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        {hotel.photoUrl && (
                          <img
                            src={hotel.photoUrl}
                            alt={hotel.name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-xl object-cover border border-[var(--fc-border)] shrink-0 bg-[var(--fc-surface-alt)]"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-base font-bold text-[var(--fc-text)]">
                              {hotel.name}
                            </span>
                            {hotel.rating > 0 && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--fc-text)] shrink-0">
                                <Star
                                  className="w-3.5 h-3.5 text-[var(--fc-warning)]"
                                  aria-hidden="true"
                                />
                                {hotel.rating.toFixed(1)}
                                {hotel.userRatingCount
                                  ? ` (${hotel.userRatingCount})`
                                  : ''}
                              </span>
                            )}
                          </div>

                          <div className="text-sm text-[var(--fc-muted)]">
                            {hotel.distanceLabel} ·{' '}
                            {hotel.hasShuttle
                              ? 'Airport shuttle nearby'
                              : 'Check shuttle with hotel'}
                          </div>

                          {hotel.address && (
                            <p className="text-xs text-[var(--fc-muted)]">
                              {hotel.address}
                            </p>
                          )}

                          {hotel.notes && (
                            <p className="text-sm text-[var(--fc-muted)]">
                              {hotel.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={Boolean(openWhyIds[hotelWhyKey])}
                          onClick={() => toggleWhy(hotelWhyKey)}
                          className="min-h-[48px] px-3 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-xs font-semibold text-[var(--fc-text)] inline-flex items-center gap-1"
                        >
                          <HelpCircle className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                          <span>{t.slider.whyOptionButton}</span>
                        </button>
                        <button
                          type="button"
                          aria-expanded={Boolean(openPriceIds[hotelPriceKey])}
                          onClick={() => togglePrice(hotelPriceKey)}
                          className="min-h-[48px] px-3 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] text-xs font-semibold text-[var(--fc-text)] inline-flex items-center gap-1"
                        >
                          <Receipt className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
                          <span>{t.slider.priceBreakdownButton}</span>
                        </button>
                        <a
                          href={hotelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[48px] px-3 py-1.5 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--fc-primary)] hover:underline ml-auto"
                        >
                          <span>Check room rate</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </div>

                      {openWhyIds[hotelWhyKey] && (
                        <p className="p-3 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-xs text-[var(--fc-text)] leading-relaxed">
                          Chosen because it is {hotel.distanceLabel.toLowerCase()} from{' '}
                          {bout.origin.iata}
                          {hotel.hasShuttle
                            ? ' with shuttle access so you do not have to wait long with luggage.'
                            : ' with easy taxi access.'}
                        </p>
                      )}

                      {openPriceIds[hotelPriceKey] && (
                        <div className="p-3 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-xs text-[var(--fc-text)] space-y-1">
                          <div className="font-bold">
                            Overnight stay cost guide:
                          </div>
                          <div>
                            • Airline hotel voucher: <strong>$0</strong> if the
                            airline arranges your room during an overnight delay.
                          </div>
                          <div>
                            • If you pay yourself: Standard airport hotel rates
                            vary tonight — tap &ldquo;Check room rate&rdquo; and keep an
                            itemized receipt to claim back.
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-3.5 shadow-sm">
              <div className="flex items-center gap-2">
                <Coffee
                  className="w-5 h-5 text-[var(--fc-primary)]"
                  aria-hidden="true"
                />
                <h3 className="text-lg font-bold text-[var(--fc-text)]">
                  {COPY.gamePlan.amenitiesTitle}
                </h3>
              </div>

              <div className="divide-y divide-[var(--fc-border)]">
                {gamePlan.amenities.map((am, idx) => (
                  <div
                    key={idx}
                    className="py-3.5 first:pt-0 last:pb-0 space-y-1"
                  >
                    <div className="text-base font-bold text-[var(--fc-text)]">
                      {am.title}
                    </div>
                    <p className="text-sm text-[var(--fc-muted)] leading-relaxed">
                      {am.details}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
