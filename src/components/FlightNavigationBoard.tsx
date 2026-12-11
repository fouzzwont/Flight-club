import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Luggage,
  MapPin,
  Navigation,
  Plane,
  RefreshCw,
  Share2,
  TrainFront,
  XCircle,
} from 'lucide-react';
import { formatPlainDate, formatPlainTime } from '../lib/dateFormat';
import {
  FlightNavigationPlan,
  FlightRouteCheckpoint,
  PreviewStageOverride,
} from '../lib/flightNavigation';
import { triggerHaptic } from '../lib/haptics';
import { FC_EASE } from '../lib/motion';
import { formatMinutesAsDuration } from '../lib/rulesEngine';

interface FlightNavigationBoardProps {
  plan: FlightNavigationPlan;
  previewStage: PreviewStageOverride;
  onChangePreviewStage: (stage: PreviewStageOverride) => void;
  compact?: boolean;
  onCheckLiveStatus?: () => void;
  isCheckingLive?: boolean;
  onShareRouteText?: (text: string) => void;
}

export const FlightNavigationBoard: React.FC<FlightNavigationBoardProps> = ({
  plan,
  previewStage,
  onChangePreviewStage,
  compact = false,
  onCheckLiveStatus,
  isCheckingLive = false,
  onShareRouteText,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const [expandedStopIds, setExpandedStopIds] = useState<Record<string, boolean>>(() => {
    const firstActive = plan.checkpoints[plan.currentCheckpointIndex]?.id;
    return firstActive ? { [firstActive]: true } : {};
  });
  const [copiedNotice, setCopiedNotice] = useState(false);

  const toggleExpandStop = (id: string) => {
    triggerHaptic('light');
    setExpandedStopIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const verdictSurface =
    plan.connectivityVerdict === 'smooth'
      ? 'bg-[var(--fc-success-bg)] border-[var(--fc-success-border)] text-[var(--fc-success)]'
      : plan.connectivityVerdict === 'moderate'
        ? 'bg-[var(--fc-warning-bg)] border-[var(--fc-warning-border)] text-[var(--fc-warning)]'
        : 'bg-[var(--fc-danger-bg)] border-[var(--fc-danger-border)] text-[var(--fc-danger)]';

  const stageButtons: { key: PreviewStageOverride; label: string }[] = [
    { key: 'auto', label: 'Current step' },
    { key: 'before_airport', label: 'To airport' },
    { key: 'at_airport', label: 'At gate' },
    { key: 'in_the_air', label: 'In air' },
    ...(plan.layoverAssessment
      ? [{ key: 'layover' as const, label: 'Layover' }]
      : []),
    { key: 'arrived', label: 'Arrivals & city' },
  ];

  const handleCopyShare = () => {
    const shareText = [
      `Flight Guide: ${plan.flightNumber} (${plan.airline})`,
      `${plan.origin.city} (${plan.origin.iata}) to ${plan.destination.city} (${plan.destination.iata}) on ${formatPlainDate(plan.date)}`,
      `Departure Terminal: ${plan.originTerminal} · Gate: ${plan.gate}`,
      `Arrival Terminal: ${plan.destinationTerminal}`,
      `${plan.currentStageSummary}`,
      `${plan.connectivityVerdictTitle}: ${plan.connectivityVerdictReason}`,
    ].join('\n');

    if (onShareRouteText) {
      onShareRouteText(shareText);
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(shareText);
    }
    triggerHaptic('success');
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 2600);
  };

  const renderCheckpointNode = (cp: FlightRouteCheckpoint, idx: number) => {
    const isCurrent = idx === plan.currentCheckpointIndex && cp.status !== 'canceled';

    if (cp.status === 'canceled') {
      return (
        <span className="w-9 h-9 rounded-full bg-[var(--fc-danger-bg)] border-2 border-[var(--fc-danger-border)] flex items-center justify-center text-[var(--fc-danger)] shadow-sm">
          <XCircle className="w-5 h-5" aria-hidden="true" />
        </span>
      );
    }
    if (isCurrent) {
      return (
        <span className="w-10 h-10 rounded-full bg-[#FF6B5B] text-[#0F172A] border-4 border-[var(--fc-surface)] shadow-md flex items-center justify-center">
          {cp.kind === 'in_flight' || cp.kind === 'security_gate' ? (
            <Plane className="w-4 h-4" aria-hidden="true" />
          ) : cp.kind === 'city_transit' || cp.kind === 'city_exit' ? (
            <TrainFront className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Navigation className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      );
    }
    if (cp.status === 'delayed') {
      return (
        <span className="w-8 h-8 rounded-full bg-[var(--fc-warning-bg)] border-2 border-[var(--fc-warning-border)] flex items-center justify-center text-[var(--fc-warning)]">
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
        </span>
      );
    }
    if (cp.status === 'completed') {
      return (
        <span className="w-8 h-8 rounded-full bg-[var(--fc-success-bg)] border-2 border-[var(--fc-success)] flex items-center justify-center text-[var(--fc-success)]">
          <Check className="w-4 h-4" aria-hidden="true" />
        </span>
      );
    }
    return (
      <span className="w-7 h-7 rounded-full bg-[var(--fc-surface)] border-2 border-[var(--fc-border)] flex items-center justify-center text-xs font-mono font-bold text-[var(--fc-muted)]">
        {idx + 1}
      </span>
    );
  };

  return (
    <div
      className={`bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl ${
        compact ? 'p-4 sm:p-5 space-y-5' : 'p-5 sm:p-7 space-y-6'
      } shadow-sm`}
    >
      {/* Top Route Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--fc-border)] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--fc-muted)]">
            <span className="font-mono font-bold text-[var(--fc-primary)]">
              {plan.flightNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[var(--fc-text)]">
              {plan.airline}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatPlainDate(plan.date)}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-[var(--fc-text)]">
            {plan.origin.city} ({plan.origin.iata}) → {plan.destination.city} (
            {plan.destination.iata})
          </h3>
          <p className="text-sm font-medium text-[var(--fc-muted)]">
            {plan.overallStatusText}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onCheckLiveStatus && (
            <button
              type="button"
              disabled={isCheckingLive}
              onClick={() => {
                triggerHaptic('light');
                onCheckLiveStatus();
              }}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-sm font-bold text-[var(--fc-text)] inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-4 h-4 ${isCheckingLive ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Check live flight</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyShare}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5"
          >
            <Share2 className="w-4 h-4 text-[var(--fc-primary)]" aria-hidden="true" />
            <span>{copiedNotice ? 'Copied!' : 'Copy route info'}</span>
          </button>
        </div>
      </div>

      {/* Key Terminal, Time & Connectivity Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]">
          <div className="text-xs font-medium text-[var(--fc-muted)]">
            Departure terminal
          </div>
          <div className="text-base font-bold text-[var(--fc-text)] mt-0.5">
            Terminal {plan.originTerminal}
          </div>
          <div className="text-xs text-[var(--fc-muted)] mt-0.5">
            {plan.originTerminalConfirmed ? 'Live terminal' : 'Usual terminal'} · Gate:{' '}
            {plan.gate}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]">
          <div className="text-xs font-medium text-[var(--fc-muted)]">
            Flight &amp; door-to-door time
          </div>
          <div className="text-base font-bold text-[var(--fc-text)] mt-0.5">
            {formatMinutesAsDuration(plan.flightDurationMinutes)} in air
          </div>
          <div className="text-xs text-[var(--fc-muted)] mt-0.5">
            ~{formatMinutesAsDuration(plan.estimatedDoorToDoorMinutes)} city to city
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]">
          <div className="text-xs font-medium text-[var(--fc-muted)]">
            Stops &amp; terminal switch
          </div>
          <div className="text-base font-bold text-[var(--fc-text)] mt-0.5">
            {plan.layoverAssessment
              ? `${plan.layoverAssessment.connectionMinutes} min in ${plan.layoverAssessment.hub.iata}`
              : 'Direct flight'}
          </div>
          <div className="text-xs text-[var(--fc-muted)] mt-0.5">
            {plan.layoverAssessment
              ? plan.layoverAssessment.sameTerminal
                ? `Same terminal (T${plan.layoverAssessment.incomingTerminal})`
                : `T${plan.layoverAssessment.incomingTerminal} to T${plan.layoverAssessment.outgoingTerminal} transfer`
              : 'No mid-trip terminal switch'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]">
          <div className="text-xs font-medium text-[var(--fc-muted)]">
            Arrival terminal
          </div>
          <div className="text-base font-bold text-[var(--fc-text)] mt-0.5">
            Terminal {plan.destinationTerminal}
          </div>
          <div className="text-xs text-[var(--fc-muted)] mt-0.5">
            {plan.destination.iata} ({plan.destination.city})
          </div>
        </div>
      </div>

      {/* Connectivity Verdict Banner */}
      <div className={`p-4 rounded-xl border ${verdictSurface} space-y-1`}>
        <div className="text-base font-bold">{plan.connectivityVerdictTitle}</div>
        <p className="text-sm text-[var(--fc-text)] leading-relaxed">
          {plan.connectivityVerdictReason}
        </p>
      </div>

      {/* Stage Preview Switcher (like Chalo / Where's My Train stop simulation) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--fc-text)]">
            Step-by-step live route ({plan.currentStageSummary})
          </span>
          <span className="text-xs text-[var(--fc-muted)]">
            Tap any stage to preview what happens there
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Preview journey stage"
          className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[var(--fc-surface-alt)] border border-[var(--fc-border)]"
        >
          {stageButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              role="tab"
              aria-selected={previewStage === btn.key}
              onClick={() => {
                triggerHaptic('light');
                onChangePreviewStage(btn.key);
              }}
              className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                previewStage === btn.key
                  ? 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)]'
                  : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* CHALO / WHERE'S MY TRAIN VERTICAL ROUTE TIMELINE */}
      <div className="relative pl-1 sm:pl-2 pt-2">
        <ol className="space-y-5 relative">
          {plan.checkpoints.map((cp, idx) => {
            const isLast = idx === plan.checkpoints.length - 1;
            const isCurrent =
              idx === plan.currentCheckpointIndex && cp.status !== 'canceled';
            const isPassed = idx < plan.currentCheckpointIndex;
            const hasDetails = Boolean(
              (cp.transitOptions && cp.transitOptions.length > 0) ||
                (cp.leftLuggage && cp.leftLuggage.length > 0) ||
                cp.tips.length > 0 ||
                cp.mapUrl
            );
            const isExpanded = Boolean(expandedStopIds[cp.id]);

            return (
              <li key={cp.id} className="relative flex gap-3.5 sm:gap-5">
                {/* Vertical Track Rail Column */}
                <div className="flex flex-col items-center shrink-0 w-10">
                  <motion.div
                    initial={false}
                    animate={
                      isCurrent && !reducedMotion
                        ? { scale: [1, 1.06, 1] }
                        : { scale: 1 }
                    }
                    transition={
                      isCurrent && !reducedMotion
                        ? { duration: 2.2, repeat: Infinity, ease: FC_EASE }
                        : { duration: 0.2 }
                    }
                    className="relative z-10"
                  >
                    {renderCheckpointNode(cp, idx)}
                  </motion.div>

                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className={`w-1 flex-1 min-h-[28px] mt-1 rounded-full transition-colors ${
                        isPassed
                          ? 'bg-[#FF6B5B]'
                          : 'bg-[var(--fc-border)]'
                      }`}
                    />
                  )}
                </div>

                {/* Checkpoint Card Content */}
                <div
                  className={`flex-1 min-w-0 pb-2 ${
                    isCurrent
                      ? 'bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] rounded-2xl p-4 sm:p-5'
                      : 'border-b border-[var(--fc-border)] pb-5'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--fc-muted)]">
                        {cp.scheduledTime && (
                          <span className="font-mono font-bold text-[var(--fc-text)]">
                            {formatPlainTime(cp.scheduledTime)}
                          </span>
                        )}
                        {cp.liveTime && cp.liveTime !== cp.scheduledTime && (
                          <span className="font-mono font-bold text-[var(--fc-warning)]">
                            Now {formatPlainTime(cp.liveTime)}
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{cp.durationText}</span>
                        </span>
                        {isCurrent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#FF6B5B]">
                              You are here
                            </span>
                          </>
                        )}
                      </div>

                      <h4 className="text-lg font-bold text-[var(--fc-text)] leading-snug">
                        {cp.title}
                      </h4>

                      <div className="text-sm font-medium text-[var(--fc-primary)] flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{cp.locationLine}</span>
                      </div>
                    </div>

                    {hasDetails && (
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpandStop(cp.id)}
                        className="min-h-[44px] px-3.5 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-xs sm:text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-1.5 self-start shrink-0"
                      >
                        <span>
                          {cp.transitOptions
                            ? 'Buses, trains & directions'
                            : 'Tips & details'}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  <p className="text-sm sm:text-base text-[var(--fc-text)] mt-2.5 leading-relaxed">
                    {cp.plainSummary}
                  </p>

                  {/* Expanded Connectivity, Metro/Bus Fares & Left Luggage */}
                  {isExpanded && hasDetails && (
                    <div className="mt-4 pt-3.5 border-t border-[var(--fc-border)] space-y-4">
                      {cp.transitOptions && cp.transitOptions.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-sm font-bold text-[var(--fc-text)] flex items-center gap-1.5">
                            <TrainFront
                              className="w-4 h-4 text-[var(--fc-primary)]"
                              aria-hidden="true"
                            />
                            <span>City-to-airport transport options</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {cp.transitOptions.map((tr) => (
                              <div
                                key={tr.id}
                                className="p-3 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] text-sm space-y-1"
                              >
                                <div className="font-bold text-[var(--fc-text)]">
                                  {tr.mode}
                                </div>
                                <div className="text-xs text-[var(--fc-muted)]">
                                  {tr.route}
                                </div>
                                <div className="text-xs font-semibold text-[var(--fc-primary)]">
                                  {tr.duration} · {tr.typicalFare}
                                </div>
                                <div className="text-xs text-[var(--fc-muted)]">
                                  {tr.stepFreeNote}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {cp.leftLuggage && cp.leftLuggage.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-sm font-bold text-[var(--fc-text)] flex items-center gap-1.5">
                            <Luggage
                              className="w-4 h-4 text-[var(--fc-primary)]"
                              aria-hidden="true"
                            />
                            <span>Bag storage / cloakroom near terminal</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {cp.leftLuggage.map((lug) => (
                              <div
                                key={lug.id}
                                className="p-3 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] text-sm space-y-0.5"
                              >
                                <div className="font-bold text-[var(--fc-text)]">
                                  {lug.name}
                                </div>
                                <div className="text-xs text-[var(--fc-muted)]">
                                  {lug.location} · {lug.hours}
                                </div>
                                <div className="text-xs font-semibold text-[var(--fc-primary)]">
                                  {lug.typicalCost}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {cp.tips.length > 0 && (
                        <ul className="space-y-1 text-sm text-[var(--fc-muted)] list-disc pl-5">
                          {cp.tips.map((tip, tIdx) => (
                            <li key={tIdx}>{tip}</li>
                          ))}
                        </ul>
                      )}

                      {cp.mapUrl && (
                        <div>
                          <a
                            href={cp.mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-sm font-bold text-[var(--fc-primary)] inline-flex items-center gap-1.5"
                          >
                            <span>View terminal &amp; transit on Google Maps</span>
                            <ExternalLink className="w-4 h-4" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};
