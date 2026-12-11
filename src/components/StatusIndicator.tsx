import React from 'react';
import { CheckCircle2, Clock, GitFork, XCircle } from 'lucide-react';
import { COPY } from '../lib/copy';
import { formatMinutesAsDuration } from '../lib/rulesEngine';
import {
  ClaimStatus,
  DisruptionSeverity,
  FlightStatus,
} from '../types/flightClub';

export const StatusIndicator: React.FC<{
  status: FlightStatus;
  delayMinutes?: number;
}> = ({ status, delayMinutes = 0 }) => {
  if (status === 'on_time') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{COPY.statusLabels.on_time}</span>
      </span>
    );
  }
  if (status === 'delayed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
        <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {COPY.statusLabels.delayed}
          {delayMinutes > 0 ? ` (${formatMinutesAsDuration(delayMinutes)})` : ''}
        </span>
      </span>
    );
  }
  if (status === 'diverted') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-400 whitespace-nowrap shrink-0">
        <GitFork className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{COPY.statusLabels.diverted}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-400 whitespace-nowrap shrink-0">
      <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{COPY.statusLabels.canceled}</span>
    </span>
  );
};

export const SeverityLabel: React.FC<{ severity: DisruptionSeverity }> = ({
  severity,
}) => {
  if (severity === 'none') return null;
  const label = COPY.severityLabels[severity];
  const color =
    severity === 'critical'
      ? 'text-red-700 dark:text-red-400'
      : severity === 'major'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-slate-600 dark:text-slate-300';

  return (
    <span className={`text-sm font-semibold ${color} whitespace-nowrap shrink-0`}>
      {label}
    </span>
  );
};

export const ClaimStatusText: React.FC<{ status: ClaimStatus }> = ({ status }) => {
  const colorMap: Record<ClaimStatus, string> = {
    Draft: 'text-slate-700 dark:text-slate-300',
    Sent: 'text-amber-700 dark:text-amber-400',
    'Awaiting response': 'text-amber-700 dark:text-amber-300',
    Paid: 'text-emerald-700 dark:text-emerald-400',
    Rejected: 'text-red-700 dark:text-red-400',
  };
  return (
    <span className={`text-sm font-semibold ${colorMap[status]} whitespace-nowrap shrink-0`}>
      {COPY.claim.statusLabels[status]}
    </span>
  );
};

