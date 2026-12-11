import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Pencil, Plane, Plus, Sparkles, Trash2, WifiOff } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataSourceBadge } from '../components/DataSourceBadge';
import { GeraldMascot } from '../components/GeraldMascot';
import { TripCardSkeleton } from '../components/SkeletonCards';
import {
  ClaimStatusText,
  SeverityLabel,
  StatusIndicator,
} from '../components/StatusIndicator';
import { TripTracker } from '../components/TripTracker';
import { COPY } from '../lib/copy';
import { formatPlainDate, formatPlainTime } from '../lib/dateFormat';
import { triggerHaptic } from '../lib/haptics';
import { useI18n } from '../lib/i18n';
import {
  getStaggerContainerVariants,
  getStaggerItemVariants,
} from '../lib/motion';
import { evaluateCompensation, getDisruptionSeverity } from '../lib/rulesEngine';
import { Bout } from '../types/flightClub';

interface DashboardPageProps {
  bouts: Bout[];
  isLoading?: boolean;
  isOffline?: boolean;
  usingOfflineSnapshot?: boolean;
  quotaPausedNotice?: string | null;
  onOpenBout: (boutId: string) => void;
  onAddBout: () => void;
  onEditBout: (bout: Bout) => void;
  onDeleteBout: (boutId: string) => void;
  onLoadSampleDisaster: () => void;
  onBookFlight?: () => void;
}

type FilterMode = 'all' | 'disrupted' | 'on_time';

export const DashboardPage: React.FC<DashboardPageProps> = ({
  bouts,
  isLoading = false,
  isOffline = false,
  usingOfflineSnapshot = false,
  quotaPausedNotice = null,
  onOpenBout,
  onAddBout,
  onEditBout,
  onDeleteBout,
  onLoadSampleDisaster,
  onBookFlight,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const { t } = useI18n();
  const [filter, setFilter] = useState<FilterMode>('all');
  const [boutToDelete, setBoutToDelete] = useState<Bout | null>(null);

  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.06, 0.04);
  const itemVariants = getStaggerItemVariants(reducedMotion, 14);

  const filtered = bouts.filter((b) => {
    if (filter === 'disrupted') return b.status !== 'on_time';
    if (filter === 'on_time') return b.status === 'on_time';
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
              {COPY.dashboard.title}
            </h1>
            {(isOffline || usingOfflineSnapshot) && (
              <span className="px-2.5 py-1 rounded-lg bg-[var(--fc-warning-bg)] border border-[var(--fc-warning-border)] text-xs font-bold text-[var(--fc-warning)] inline-flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.offline.badge}</span>
              </span>
            )}
          </div>
          <p className="text-base text-[var(--fc-muted)] mt-1">
            {COPY.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onBookFlight && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onBookFlight();
              }}
              className="min-h-[48px] px-4 py-2 bg-[var(--fc-accent)] hover:opacity-90 text-[var(--fc-accent-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plane className="w-4 h-4" aria-hidden="true" />
              <span>Book flight</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onLoadSampleDisaster();
            }}
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4 text-[var(--fc-primary)]" />
            <span>{COPY.dashboard.ctaSample}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onAddBout();
            }}
            className="min-h-[48px] px-5 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-opacity whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{COPY.dashboard.ctaAdd}</span>
          </button>
        </div>
      </div>

      {usingOfflineSnapshot && (
        <div
          role="status"
          className="p-3.5 rounded-xl border border-[var(--fc-warning-border)] bg-[var(--fc-warning-bg)] text-sm font-medium text-[var(--fc-warning)] flex items-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.offline.banner}</span>
        </div>
      )}

      {quotaPausedNotice && (
        <div
          role="status"
          className="p-3.5 rounded-xl border border-[var(--fc-warning-border)] bg-[var(--fc-warning-bg)] text-sm font-medium text-[var(--fc-warning)]"
        >
          {quotaPausedNotice}
        </div>
      )}

      {/* Filter Bar */}
      {bouts.length > 0 && (
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div
            className="inline-flex items-center gap-1 p-1 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-xl"
            role="tablist"
            aria-label="Filter trips"
          >
            {(['all', 'disrupted', 'on_time'] as FilterMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={filter === mode}
                onClick={() => {
                  triggerHaptic('light');
                  setFilter(mode);
                }}
                className={`min-h-[48px] px-4 py-2 text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  filter === mode
                    ? 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)]'
                    : 'text-[var(--fc-muted)] hover:bg-[var(--fc-surface-alt)]'
                }`}
              >
                {COPY.dashboard.filters[mode]}
              </button>
            ))}
          </div>

          <span className="text-sm font-medium text-[var(--fc-muted)] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'trip' : 'trips'} shown
          </span>
        </div>
      )}

      {/* Loading Skeleton State */}
      {isLoading && bouts.length === 0 ? (
        <TripCardSkeleton count={2} />
      ) : bouts.length === 0 ? (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5 shadow-sm">
          <div className="flex justify-center">
            <GeraldMascot size="lg" mood="gentle" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[var(--fc-text)]">
              {COPY.dashboard.emptyTitle}
            </h2>
            <p className="text-base text-[var(--fc-muted)] max-w-md mx-auto leading-relaxed">
              {COPY.dashboard.emptyBody}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {onBookFlight && (
              <button
                type="button"
                onClick={onBookFlight}
                className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-accent)] hover:opacity-90 text-[var(--fc-accent-fg)] rounded-xl text-base font-bold inline-flex items-center gap-2"
              >
                <Plane className="w-5 h-5" aria-hidden="true" />
                <span>Book a flight</span>
              </button>
            )}
            <button
              type="button"
              onClick={onAddBout}
              className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-base font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              <span>{COPY.dashboard.ctaAdd}</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleDisaster}
              className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-surface-alt)] hover:opacity-90 text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-base font-semibold"
            >
              {COPY.dashboard.ctaSample}
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-8 text-center space-y-4">
          <p className="text-base text-[var(--fc-muted)]">
            No trips match this filter.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="min-h-[48px] px-5 py-2 rounded-xl bg-[var(--fc-primary)] text-[var(--fc-primary-fg)] text-sm font-bold"
          >
            Show all trips
          </button>
        </div>
      ) : (
        <motion.div
          key={filter}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
          initial={reducedMotion ? false : 'hidden'}
          animate="visible"
          variants={containerVariants}
        >
          {filtered.map((bout) => {
            const assessment = evaluateCompensation(bout);
            const severity = getDisruptionSeverity(bout);
            const receiptTotal = bout.receipts.reduce((s, r) => s + r.amount, 0);
            const terminal = bout.terminal || bout.flightDataMeta?.terminal || '';
            const gate = bout.gate || '';

            return (
              <motion.div
                key={bout.id}
                variants={itemVariants}
                className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors overflow-hidden shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--fc-muted)]">
                      <span className="font-mono font-bold text-[var(--fc-primary)]">
                        {bout.flightNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-medium">{bout.airline}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatPlainDate(bout.date)}</span>
                    </div>
                    <DataSourceBadge
                      meta={bout.flightDataMeta}
                      isSample={bout.isSample}
                      compact
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenBout(bout.id)}
                    className="w-full text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fc-primary)] rounded-lg"
                  >
                    <h2 className="text-xl font-bold text-[var(--fc-text)] tracking-tight group-hover:text-[var(--fc-primary)] transition-colors">
                      {bout.origin.city} ({bout.origin.iata}) →{' '}
                      {bout.destination.city} ({bout.destination.iata})
                    </h2>
                    <p className="text-sm text-[var(--fc-muted)] mt-0.5">
                      Scheduled {formatPlainTime(bout.scheduledDeparture)} to{' '}
                      {formatPlainTime(bout.scheduledArrival)} (local airport time)
                      {(terminal || gate) && (
                        <span>
                          {' '}
                          · {terminal ? `Terminal ${terminal}` : ''}
                          {terminal && gate ? ', ' : ''}
                          {gate && gate !== 'To be announced' ? `Gate ${gate}` : ''}
                        </span>
                      )}
                    </p>
                  </button>

                  {/* Dotted path Trip Tracker with moving coral plane */}
                  <TripTracker bout={bout} compact />

                  {/* Plain status row */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
                    <StatusIndicator
                      status={bout.status}
                      delayMinutes={bout.delayMinutes}
                    />
                    {severity !== 'none' && (
                      <>
                        <span className="text-[var(--fc-muted)]" aria-hidden="true">
                          ·
                        </span>
                        <SeverityLabel severity={severity} />
                      </>
                    )}
                    <span className="text-[var(--fc-muted)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-sm text-[var(--fc-muted)]">
                      Airline request:{' '}
                      <ClaimStatusText status={bout.claim.status} />
                    </span>
                  </div>
                </div>

                {/* Money & Receipts summary */}
                <div className="ticket-divider pt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs font-medium text-[var(--fc-muted)]">
                        {COPY.gamePlan.owedTitle}
                      </div>
                      <div
                        className={`font-mono text-base font-bold tabular-nums mt-0.5 ${
                          assessment.amount > 0
                            ? 'text-[var(--fc-success)]'
                            : 'text-[var(--fc-text)]'
                        }`}
                      >
                        {assessment.amount > 0
                          ? `${assessment.currency} ${assessment.amount}`
                          : bout.status === 'on_time'
                            ? 'None (on time)'
                            : 'Refund or meals/hotel'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[var(--fc-muted)]">
                        Saved receipts
                      </div>
                      <div className="font-mono text-base font-bold text-[var(--fc-text)] tabular-nums mt-0.5">
                        {bout.receipts.length > 0
                          ? `${bout.receipts[0].currency} ${receiptTotal.toFixed(2)}`
                          : 'None added'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditBout(bout)}
                        className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-[var(--fc-text)] text-sm font-semibold inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-4 h-4" />
                        <span>{COPY.dashboard.editTrip}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBoutToDelete(bout)}
                        className="min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--fc-danger-border)] bg-[var(--fc-danger-bg)] hover:opacity-90 text-[var(--fc-danger)] text-sm font-semibold inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{COPY.dashboard.deleteTrip}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenBout(bout.id)}
                      className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <span>{COPY.dashboard.openTrip}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <ConfirmDialog
        open={Boolean(boutToDelete)}
        title={COPY.dashboard.confirmDeleteTitle}
        body={
          boutToDelete
            ? `${COPY.dashboard.confirmDeleteBody} (${boutToDelete.flightNumber}: ${boutToDelete.origin.city} to ${boutToDelete.destination.city})`
            : COPY.dashboard.confirmDeleteBody
        }
        confirmLabel={COPY.dashboard.confirmDeleteYes}
        cancelLabel={COPY.dashboard.confirmDeleteNo}
        onConfirm={() => {
          if (boutToDelete) {
            onDeleteBout(boutToDelete.id);
          }
          setBoutToDelete(null);
        }}
        onCancel={() => setBoutToDelete(null)}
      />
    </div>
  );
};
