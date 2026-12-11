import React, { useEffect, useState } from 'react';
import { HelpCircle, Loader2, RefreshCw } from 'lucide-react';
import { COPY } from '../lib/copy';
import { formatAirportLocalTime, formatPlainTime } from '../lib/dateFormat';
import { formatMinutesAsDuration } from '../lib/rulesEngine';
import {
  Bout,
  DisruptionReason,
  DisruptionSeverity,
  FlightStatus,
} from '../types/flightClub';
import { DataSourceBadge } from './DataSourceBadge';
import { ReadAloudButton } from './ReadAloudButton';

interface DepartureBoardBannerProps {
  bout: Bout;
  severity: DisruptionSeverity;
  isRefreshing?: boolean;
  cooldownUntilMs?: number;
  quotaPausedNotice?: string | null;
  onRefreshFlightStatus?: () => void;
  onSummonOpponent: (preset: {
    status: FlightStatus;
    delayMinutes: number;
    reason: DisruptionReason;
    missedConnection?: boolean;
    label: string;
  }) => void;
}

export const DepartureBoardBanner: React.FC<DepartureBoardBannerProps> = ({
  bout,
  severity,
  isRefreshing = false,
  cooldownUntilMs = 0,
  quotaPausedNotice = null,
  onRefreshFlightStatus,
  onSummonOpponent,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (cooldownUntilMs <= Date.now()) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= cooldownUntilMs) {
        window.clearInterval(id);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntilMs]);

  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntilMs - nowMs) / 1000));

  const effectiveDelay =
    typeof bout.arrivalDelayMinutes === 'number' && bout.arrivalDelayMinutes > 0
      ? bout.arrivalDelayMinutes
      : bout.delayMinutes;

  const statusPlainText =
    bout.status === 'on_time'
      ? COPY.statusLabels.on_time
      : bout.status === 'canceled'
        ? COPY.statusLabels.canceled
        : bout.status === 'diverted'
          ? COPY.statusLabels.diverted
          : `${COPY.statusLabels.delayed} (${formatMinutesAsDuration(effectiveDelay)})`;

  const statusAccent =
    bout.status === 'on_time'
      ? 'text-[var(--fc-success)] border-[var(--fc-success-border)] bg-[var(--fc-success-bg)]'
      : bout.status === 'canceled' || bout.status === 'diverted'
        ? 'text-[var(--fc-danger)] border-[var(--fc-danger-border)] bg-[var(--fc-danger-bg)]'
        : 'text-[var(--fc-warning)] border-[var(--fc-warning-border)] bg-[var(--fc-warning-bg)]';

  const bannerMessage =
    bout.status === 'on_time'
      ? COPY.banners.onTime
      : bout.status === 'canceled'
        ? COPY.banners.canceled
        : bout.status === 'diverted'
          ? bout.flightDataMeta?.divertedToIata
            ? `Your plane was sent to ${bout.flightDataMeta.divertedToIata} instead of ${bout.destination.iata}. Here is how to get to your destination.`
            : COPY.banners.diverted
          : bout.missedConnection
            ? COPY.banners.missedConnection
            : COPY.banners.delayed(
                formatMinutesAsDuration(effectiveDelay),
                COPY.reasonLabels[bout.reason]
              );

  const terminal = bout.terminal || bout.flightDataMeta?.terminal || '';
  const gate = bout.gate && bout.gate !== 'To be announced' ? bout.gate : '';

  const speechSummary = `${bout.airline} flight ${bout.flightNumber}, from ${bout.origin.city} to ${bout.destination.city}. Status: ${statusPlainText}. ${bannerMessage}${terminal ? ` Terminal ${terminal}.` : ''}${gate ? ` Gate ${gate}.` : ''}`;

  const renderPracticeButtons = () => (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() =>
          onSummonOpponent({
            status: 'delayed',
            delayMinutes: 120,
            reason: 'atc',
            label: COPY.demo.delay2h,
          })
        }
        className="min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold transition-colors"
      >
        {COPY.demo.delay2h}
      </button>

      <button
        type="button"
        onClick={() =>
          onSummonOpponent({
            status: 'delayed',
            delayMinutes: 240,
            reason: 'technical',
            label: COPY.demo.delay4h,
          })
        }
        className="min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold transition-colors"
      >
        {COPY.demo.delay4h}
      </button>

      <button
        type="button"
        onClick={() =>
          onSummonOpponent({
            status: 'canceled',
            delayMinutes: 0,
            reason: 'operational',
            label: COPY.demo.canceled,
          })
        }
        className="min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold transition-colors"
      >
        {COPY.demo.canceled}
      </button>

      <button
        type="button"
        onClick={() =>
          onSummonOpponent({
            status: 'delayed',
            delayMinutes: 195,
            reason: 'crew',
            missedConnection: true,
            label: COPY.demo.missedConnection,
          })
        }
        className="min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold transition-colors"
      >
        {COPY.demo.missedConnection}
      </button>

      {bout.status !== 'on_time' && (
        <button
          type="button"
          onClick={() =>
            onSummonOpponent({
              status: 'on_time',
              delayMinutes: 0,
              reason: 'unknown',
              missedConnection: false,
              label: COPY.demo.resetOnTime,
            })
          }
          className="min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-muted)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold transition-colors"
        >
          {COPY.demo.resetOnTime}
        </button>
      )}
    </div>
  );

  return (
    <section
      aria-label="Flight status summary"
      className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-hidden shadow-sm"
    >
      {/* Top Flight Summary Strip */}
      <div className="px-4 sm:px-5 py-3.5 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)] grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
        <div>
          <div className="text-xs font-medium text-[var(--fc-muted)]">Flight</div>
          <div className="text-base font-bold text-[var(--fc-text)]">
            {bout.flightNumber}
          </div>
          {bout.flightDataMeta?.codeshareNote && (
            <div className="text-xs text-[var(--fc-muted)]">
              {bout.flightDataMeta.codeshareNote}
            </div>
          )}
        </div>
        <div>
          <div className="text-xs font-medium text-[var(--fc-muted)]">Route</div>
          <div className="text-base font-bold text-[var(--fc-text)]">
            {bout.origin.iata} to {bout.destination.iata}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-[var(--fc-muted)]">
            Departure time
          </div>
          <div className="text-sm font-bold text-[var(--fc-text)]">
            {formatAirportLocalTime(
              bout.newDeparture || bout.scheduledDeparture,
              bout.origin
            )}
            {bout.status === 'delayed' &&
              bout.newDeparture &&
              bout.newDeparture !== bout.scheduledDeparture && (
                <span className="block text-[var(--fc-muted)] line-through font-normal text-xs">
                  Originally {formatPlainTime(bout.scheduledDeparture)}
                </span>
              )}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-[var(--fc-muted)]">
            Terminal &amp; Gate
          </div>
          <div className="text-sm font-bold text-[var(--fc-text)]">
            {terminal || gate
              ? `${terminal ? `Terminal ${terminal}` : 'Terminal TBA'}${
                  gate ? ` · Gate ${gate}` : ''
                }`
              : 'Not posted yet'}
          </div>
        </div>
        <div className="sm:text-right">
          <div className="text-xs font-medium text-[var(--fc-muted)] mb-1">
            Flight Status
          </div>
          <span
            className={`inline-block px-3 py-1 rounded-lg border text-xs font-bold ${statusAccent}`}
          >
            {statusPlainText}
          </span>
        </div>
      </div>

      {/* Plain Status Message + Data Badge + Check Again + Read Aloud */}
      <div className="px-4 sm:px-5 py-4 space-y-4">
        {quotaPausedNotice && !bout.isSample && (
          <div
            role="status"
            className="p-3.5 rounded-xl border border-[var(--fc-warning-border)] bg-[var(--fc-warning-bg)] text-sm font-medium text-[var(--fc-warning)]"
          >
            {quotaPausedNotice}
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <DataSourceBadge
                meta={bout.flightDataMeta}
                isSample={bout.isSample}
              />
              {severity !== 'none' && (
                <span className="text-xs font-semibold text-[var(--fc-muted)]">
                  {COPY.severityLabels[severity]}
                </span>
              )}
            </div>

            <p className="text-base font-semibold text-[var(--fc-text)] leading-snug pt-0.5">
              {bannerMessage}
            </p>

            {bout.status !== 'on_time' && (
              <p className="text-sm font-medium text-[var(--fc-muted)]">
                {bout.reason && bout.reason !== 'unknown'
                  ? `Reason shared: ${COPY.reasonLabels[bout.reason]}`
                  : COPY.dataSources.reasonNotGiven}
              </p>
            )}

            {typeof bout.departureDelayMinutes === 'number' &&
              typeof bout.arrivalDelayMinutes === 'number' &&
              bout.departureDelayMinutes !== bout.arrivalDelayMinutes &&
              bout.status === 'delayed' && (
                <p className="text-xs text-[var(--fc-muted)]">
                  Departure delay: {formatMinutesAsDuration(bout.departureDelayMinutes)}.
                  Arrival delay (used for travel rights):{' '}
                  {formatMinutesAsDuration(bout.arrivalDelayMinutes)}.
                </p>
              )}

            {bout.missedConnection && bout.flightDataMeta?.missedConnectionDetail && (
              <p className="text-sm text-[var(--fc-warning)] font-medium">
                {bout.flightDataMeta.missedConnectionDetail}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!bout.isSample && onRefreshFlightStatus && (
              <button
                type="button"
                disabled={isRefreshing || cooldownSeconds > 0}
                onClick={onRefreshFlightStatus}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] disabled:opacity-60 text-sm font-bold text-[var(--fc-text)] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                {isRefreshing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{COPY.dataSources.checkingNow}</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {cooldownSeconds > 0
                        ? COPY.dataSources.checkAgainCooldown(cooldownSeconds)
                        : COPY.dataSources.checkAgainButton}
                    </span>
                  </>
                )}
              </button>
            )}
            <ReadAloudButton
              speechId={`banner-${bout.id}`}
              text={speechSummary}
            />
          </div>
        </div>

        {/* Practice Controls */}
        {bout.isSample ? (
          <div className="pt-3 border-t border-[var(--fc-border)] space-y-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--fc-primary)]">
              <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{COPY.demo.summonLabel}:</span>
            </span>
            {renderPracticeButtons()}
          </div>
        ) : (
          <details className="pt-3 border-t border-[var(--fc-border)]">
            <summary className="cursor-pointer min-h-[40px] inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-primary)]">
              <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Test what-if delay scenarios on this trip (practice only)</span>
            </summary>
            <div className="pt-3">{renderPracticeButtons()}</div>
          </details>
        )}
      </div>
    </section>
  );
};
