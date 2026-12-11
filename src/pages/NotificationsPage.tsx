import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCheck } from 'lucide-react';
import { GeraldMascot } from '../components/GeraldMascot';
import { COPY } from '../lib/copy';
import { formatPlainTimestamp } from '../lib/dateFormat';
import {
  getStaggerContainerVariants,
  getStaggerItemVariants,
} from '../lib/motion';
import { ClubNotification } from '../types/flightClub';

interface NotificationsPageProps {
  notifications: ClubNotification[];
  onBack: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenBout: (boutId: string) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  onBack,
  onMarkRead,
  onMarkAllRead,
  onOpenBout,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.05, 0.03);
  const itemVariants = getStaggerItemVariants(reducedMotion, 12);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{COPY.nav.backToTrips}</span>
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
            {COPY.notifications.title}
          </h1>
          <p className="text-base text-[var(--fc-muted)]">
            {COPY.notifications.subtitle}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-[var(--fc-primary)]" />
            <span>{COPY.notifications.markAllRead}</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-8 flex items-center gap-4 shadow-sm">
          <GeraldMascot size="md" mood="gentle" />
          <p className="text-base text-[var(--fc-muted)]">
            {COPY.notifications.empty}
          </p>
        </div>
      ) : (
        <motion.div
          className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl divide-y divide-[var(--fc-border)] shadow-sm"
          initial={reducedMotion ? false : 'hidden'}
          animate="visible"
          variants={containerVariants}
        >
          {notifications.map((n) => {
            const severityTone =
              n.severity === 'critical'
                ? 'text-[var(--fc-danger)]'
                : n.severity === 'warning'
                  ? 'text-[var(--fc-warning)]'
                  : n.severity === 'success'
                    ? 'text-[var(--fc-success)]'
                    : 'text-[var(--fc-primary)]';

            return (
              <motion.div
                key={n.id}
                variants={itemVariants}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  !n.read ? 'bg-[var(--fc-tint-bg)]' : ''
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={`font-bold ${severityTone}`}>
                      {n.title}
                    </span>
                    <span className="text-[var(--fc-muted)]">
                      {formatPlainTimestamp(n.createdAt)}
                    </span>
                    {!n.read && (
                      <span className="px-2 py-0.5 rounded bg-[var(--fc-warning-bg)] border border-[var(--fc-warning-border)] text-xs font-bold text-[var(--fc-warning)]">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-base text-[var(--fc-text)] leading-relaxed">
                    {n.message}
                  </p>
                </div>

                {n.boutId && (
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(n.id);
                      onOpenBout(n.boutId!);
                    }}
                    className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center transition-colors"
                  >
                    <span>{COPY.dashboard.openTrip}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
};
