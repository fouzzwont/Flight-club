import React from 'react';
import { Radio, Clock, FlaskConical } from 'lucide-react';
import { COPY } from '../lib/copy';
import { formatRelativeTimeAgo } from '../lib/dateFormat';
import { FlightDataMeta, FlightDataSource } from '../types/flightClub';

interface DataSourceBadgeProps {
  source?: FlightDataSource;
  checkedAt?: string | null;
  meta?: FlightDataMeta | null;
  isSample?: boolean;
  compact?: boolean;
}

export const DataSourceBadge: React.FC<DataSourceBadgeProps> = ({
  source,
  checkedAt,
  meta,
  isSample,
  compact = false,
}) => {
  const effectiveSource: FlightDataSource = isSample
    ? 'sample'
    : source || meta?.dataSource || 'sample';

  const timestamp = checkedAt || meta?.lastCheckedAt || null;
  const rel = timestamp ? formatRelativeTimeAgo(timestamp) : null;

  if (effectiveSource === 'sample') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold bg-[var(--fc-surface-alt)] border-[var(--fc-border)] text-[var(--fc-muted)]"
        title="Sample trip details for practice"
      >
        <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{COPY.dataSources.sampleLabel}</span>
      </span>
    );
  }

  if (effectiveSource === 'cached' || meta?.quotaPaused) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold bg-[var(--fc-warning-bg)] border-[var(--fc-warning-border)] text-[var(--fc-warning)]"
        title={timestamp ? `Last checked ${new Date(timestamp).toLocaleString()}` : undefined}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {COPY.dataSources.cachedLabel}
          {!compact && rel ? ` · Updated ${rel}` : ''}
        </span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold bg-[var(--fc-success-bg)] border-[var(--fc-success-border)] text-[var(--fc-success)]"
      title={timestamp ? `Last checked ${new Date(timestamp).toLocaleString()}` : undefined}
    >
      <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {COPY.dataSources.liveLabel}
        {!compact && rel ? ` · Updated ${rel}` : ''}
      </span>
    </span>
  );
};
