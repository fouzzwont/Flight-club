import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '../lib/i18n';
import { FC_EASE } from '../lib/motion';
import { getTripTrackerInfo } from '../lib/tripTracker';
import { Bout } from '../types/flightClub';

interface TripTrackerProps {
  bout: Bout;
  compact?: boolean;
}

export const TripTracker: React.FC<TripTrackerProps> = ({
  bout,
  compact = false,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const { t } = useI18n();
  const info = getTripTrackerInfo(bout);

  const stages = [
    { key: 'checked_in' as const, label: t.tracker.checkedIn, pos: 8 },
    { key: 'boarding' as const, label: t.tracker.boarding, pos: 36 },
    { key: 'in_the_air' as const, label: t.tracker.inTheAir, pos: 68 },
    { key: 'landed' as const, label: t.tracker.landed, pos: 94 },
  ];

  const activeStage = stages[info.stageIndex];
  const planeLeftPct = `${Math.round(info.progress * 100)}%`;

  return (
    <div
      className={`rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] ${
        compact ? 'px-3.5 py-3' : 'px-4 sm:px-5 py-4'
      }`}
      role="progressbar"
      aria-label={`${t.tracker.label}: ${activeStage.label}`}
      aria-valuemin={1}
      aria-valuemax={4}
      aria-valuenow={info.stageIndex + 1}
      aria-valuetext={`${activeStage.label}${
        info.disruptionBadge ? ` (${info.disruptionBadge})` : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--fc-muted)] mb-2">
        <span className="font-mono text-[var(--fc-text)]">
          {bout.origin.iata}
        </span>
        <span className="text-[var(--fc-primary)] font-semibold">
          {activeStage.label}
          {info.disruptionBadge ? ` · ${info.disruptionBadge}` : ''}
        </span>
        <span className="font-mono text-[var(--fc-text)]">
          {bout.destination.iata}
        </span>
      </div>

      {/* Dotted Flight Track + Coral Paper Plane */}
      <div className="relative h-8 flex items-center">
        {/* Background dotted path */}
        <div
          aria-hidden="true"
          className="w-full border-t-2 border-dotted border-[var(--fc-border)]"
        />

        {/* Completed track highlight */}
        <motion.div
          aria-hidden="true"
          className="absolute left-0 top-1/2 -translate-y-1/2 h-0.5 rounded-full bg-[#FF6B5B]/75"
          initial={false}
          animate={{ width: planeLeftPct }}
          transition={
            reducedMotion ? { duration: 0.1 } : { duration: 0.65, ease: FC_EASE }
          }
        />

        {/* Milestone dots */}
        {stages.map((st, idx) => {
          const reached = idx <= info.stageIndex;
          const isCurrent = idx === info.stageIndex;
          return (
            <div
              key={st.key}
              aria-hidden="true"
              style={{ left: `${st.pos}%` }}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${
                isCurrent
                  ? 'w-3.5 h-3.5 bg-[#FF6B5B] ring-4 ring-[#FF6B5B]/20'
                  : reached
                    ? 'w-2.5 h-2.5 bg-[#FF6B5B]'
                    : 'w-2.5 h-2.5 bg-[var(--fc-surface)] border-2 border-[var(--fc-border)]'
              }`}
            />
          );
        })}

        {/* Moving Coral Plane */}
        <motion.div
          aria-hidden="true"
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
          initial={false}
          animate={{ left: planeLeftPct }}
          transition={
            reducedMotion
              ? { duration: 0.1 }
              : { type: 'spring', stiffness: 160, damping: 22 }
          }
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--fc-surface)] border border-[var(--fc-border)] shadow-sm">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-[#FF6B5B]"
              fill="currentColor"
            >
              <path d="M21.5 11.4L4.2 4.1c-.6-.2-1.2.4-.9 1l2.8 6.3-2.8 6.3c-.3.6.3 1.2.9 1l17.3-7.3c.6-.3.6-1.1 0-1.4zM6.9 11l-1.5-3.4 9.7 4.1H6.9zm-1.5 5.4L6.9 13h8.2l-9.7 3.4z" />
            </svg>
          </span>
        </motion.div>
      </div>

      {/* Stage Labels */}
      <div
        className={`grid grid-cols-4 gap-1 mt-1 text-center ${
          compact ? 'text-[15px]' : 'text-xs'
        }`}
      >
        {stages.map((st, idx) => {
          const isCurrent = idx === info.stageIndex;
          const reached = idx <= info.stageIndex;
          return (
            <span
              key={st.key}
              className={`leading-tight truncate ${
                isCurrent
                  ? 'font-bold text-[var(--fc-text)]'
                  : reached
                    ? 'font-semibold text-[var(--fc-text)]'
                    : 'font-medium text-[var(--fc-muted)]'
              }`}
            >
              {st.label}
            </span>
          );
        })}
      </div>
    </div>
  );
};
