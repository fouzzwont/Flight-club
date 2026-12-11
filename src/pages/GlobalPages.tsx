import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  FileText,
  HelpCircle,
  MapPin,
  Plus,
  Receipt as ReceiptIcon,
  Settings,
  Sparkles,
} from 'lucide-react';
import { GeraldMascot } from '../components/GeraldMascot';
import { ReadAloudButton } from '../components/ReadAloudButton';
import { ClaimStatusText, StatusIndicator } from '../components/StatusIndicator';
import { COPY } from '../lib/copy';
import { formatPlainDate } from '../lib/dateFormat';
import {
  getStaggerContainerVariants,
  getStaggerItemVariants,
} from '../lib/motion';
import { evaluateCompensation } from '../lib/rulesEngine';
import { Bout } from '../types/flightClub';

export const MorePage: React.FC<{
  unreadCount: number;
  onNavigate: (path: string) => void;
}> = ({ unreadCount, onNavigate }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.055, 0.03);
  const itemVariants = getStaggerItemVariants(reducedMotion, 12);

  const items = [
    {
      path: '/places',
      title: COPY.nav.placesBeen,
      description: 'See the airports and cities from your saved trips.',
      icon: MapPin,
    },
    {
      path: '/claims',
      title: COPY.claim.title,
      description: 'Check every airline request and letter status in one place.',
      icon: FileText,
    },
    {
      path: '/receipts',
      title: COPY.receipts.title,
      description: 'View all food, hotel, and taxi receipts across your trips.',
      icon: ReceiptIcon,
    },
    {
      path: '/notifications',
      title:
        unreadCount > 0
          ? `${COPY.notifications.title} (${unreadCount} new)`
          : COPY.notifications.title,
      description: 'Flight status changes, reminders, and airline reply updates.',
      icon: Bell,
    },
    {
      path: '/rules',
      title: COPY.nav.tips,
      description: 'Simple habits that protect your time and money at the airport.',
      icon: BookOpen,
    },
    {
      path: '/settings',
      title: COPY.nav.settings,
      description: 'Change text size, color theme, and family contact.',
      icon: Settings,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
          {COPY.nav.more}
        </h1>
        <p className="text-base text-[var(--fc-muted)] mt-1">
          All tools, travel tips, and settings in one easy list.
        </p>
      </div>

      <motion.div
        className="space-y-3"
        initial={reducedMotion ? false : 'hidden'}
        animate="visible"
        variants={containerVariants}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.path}
              variants={itemVariants}
              type="button"
              onClick={() => onNavigate(item.path)}
              className="w-full min-h-[64px] p-4 sm:p-5 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-2xl flex items-center justify-between gap-4 text-left transition-colors shadow-sm"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] text-[var(--fc-primary)] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-bold text-[var(--fc-text)]">
                    {item.title}
                  </div>
                  <p className="text-sm text-[var(--fc-muted)] mt-0.5">
                    {item.description}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-[var(--fc-muted)] shrink-0" />
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
};

export const PlacesBeenPage: React.FC<{
  bouts: Bout[];
  onBack: () => void;
  onOpenBout: (boutId: string) => void;
}> = ({ bouts, onBack, onOpenBout }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.055, 0.03);
  const itemVariants = getStaggerItemVariants(reducedMotion, 12);

  const airportsMap = new Map<
    string,
    { iata: string; city: string; country: string; visits: number }
  >();
  for (const b of bouts) {
    for (const ap of [b.origin, b.destination]) {
      const existing = airportsMap.get(ap.iata);
      if (existing) {
        existing.visits += 1;
      } else {
        airportsMap.set(ap.iata, {
          iata: ap.iata,
          city: ap.city,
          country: ap.country,
          visits: 1,
        });
      }
    }
  }
  const airports = Array.from(airportsMap.values());

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="space-y-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:bg-[var(--fc-surface-alt)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{COPY.nav.backToTrips}</span>
        </button>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
          {COPY.nav.placesBeen}
        </h1>
        <p className="text-base text-[var(--fc-muted)]">
          Cities and airports from the trips you have saved here.
        </p>
      </div>

      {airports.length === 0 ? (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-8 flex items-center gap-4 shadow-sm">
          <GeraldMascot size="md" mood="gentle" />
          <p className="text-base text-[var(--fc-muted)]">
            {COPY.dashboard.emptyTitle}
          </p>
        </div>
      ) : (
        <>
          <motion.div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            initial={reducedMotion ? false : 'hidden'}
            animate="visible"
            variants={containerVariants}
          >
            {airports.map((ap) => (
              <motion.div
                key={ap.iata}
                variants={itemVariants}
                className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-1.5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-lg font-bold text-[var(--fc-primary)]">
                    {ap.iata}
                  </span>
                  <span className="text-xs font-semibold text-[var(--fc-muted)]">
                    {ap.visits} {ap.visits === 1 ? 'trip' : 'trips'}
                  </span>
                </div>
                <div className="text-lg font-bold text-[var(--fc-text)]">
                  {ap.city}
                </div>
                <div className="text-sm text-[var(--fc-muted)]">
                  {ap.country}
                </div>
              </motion.div>
            ))}
          </motion.div>

          <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl divide-y divide-[var(--fc-border)] shadow-sm">
            <div className="px-5 py-3.5 bg-[var(--fc-surface-alt)] font-bold text-sm text-[var(--fc-text)] rounded-t-2xl">
              Your saved routes
            </div>
            {bouts.map((b) => (
              <div
                key={b.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-base font-bold text-[var(--fc-text)]">
                    {b.origin.city} ({b.origin.iata}) → {b.destination.city} (
                    {b.destination.iata})
                  </div>
                  <div className="text-sm text-[var(--fc-muted)]">
                    {b.airline} {b.flightNumber} · {formatPlainDate(b.date)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenBout(b.id)}
                  className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-1.5 self-start sm:self-center"
                >
                  <span>{COPY.dashboard.openTrip}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
};

export const ClaimsOverviewPage: React.FC<{
  bouts: Bout[];
  onBack: () => void;
  onOpenBout: (boutId: string) => void;
}> = ({ bouts, onBack, onOpenBout }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.055, 0.03);
  const itemVariants = getStaggerItemVariants(reducedMotion, 12);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="space-y-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:bg-[var(--fc-surface-alt)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{COPY.nav.backToTrips}</span>
        </button>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
          {COPY.claim.title}
        </h1>
        <p className="text-base text-[var(--fc-muted)]">
          Keep track of letters sent to airlines and any money owed across your trips.
        </p>
      </div>

      {bouts.length === 0 ? (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-8 flex items-center gap-4 shadow-sm">
          <GeraldMascot size="md" mood="gentle" />
          <p className="text-base text-[var(--fc-muted)]">
            {COPY.dashboard.emptyTitle}
          </p>
        </div>
      ) : (
        <motion.div
          className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl divide-y divide-[var(--fc-border)] shadow-sm"
          initial={reducedMotion ? false : 'hidden'}
          animate="visible"
          variants={containerVariants}
        >
          {bouts.map((bout) => {
            const assessment = evaluateCompensation(bout);
            return (
              <motion.div
                key={bout.id}
                variants={itemVariants}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-sm text-[var(--fc-muted)]">
                    <span className="font-mono font-bold text-[var(--fc-primary)] text-base">
                      {bout.flightNumber}
                    </span>
                    <span className="font-semibold text-[var(--fc-text)]">
                      {bout.origin.city} ({bout.origin.iata}) →{' '}
                      {bout.destination.city} ({bout.destination.iata})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatPlainDate(bout.date)}</span>
                    <span aria-hidden="true">·</span>
                    <StatusIndicator
                      status={bout.status}
                      delayMinutes={bout.delayMinutes}
                    />
                  </div>
                  <div className="text-sm text-[var(--fc-muted)]">
                    {assessment.regulation} · Follow-up date:{' '}
                    <span className="font-semibold text-[var(--fc-text)]">
                      {bout.claim.followUpDeadline
                        ? formatPlainDate(bout.claim.followUpDeadline)
                        : 'Not set yet'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="sm:text-right">
                    <ClaimStatusText status={bout.claim.status} />
                    <div
                      className={`font-mono text-base font-bold tabular-nums mt-0.5 ${
                        assessment.amount > 0
                          ? 'text-[var(--fc-success)]'
                          : 'text-[var(--fc-text)]'
                      }`}
                    >
                      {assessment.amount > 0
                        ? `${assessment.currency} ${assessment.amount}`
                        : 'Refund or expenses'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenBout(bout.id)}
                    className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-1.5 shrink-0 transition-opacity"
                  >
                    <span>{COPY.dashboard.openTrip}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
};

export const ReceiptsOverviewPage: React.FC<{
  bouts: Bout[];
  onBack: () => void;
  onOpenBout: (boutId: string) => void;
}> = ({ bouts, onBack, onOpenBout }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.05, 0.03);
  const itemVariants = getStaggerItemVariants(reducedMotion, 12);

  const allReceipts = bouts.flatMap((b) =>
    b.receipts.map((r) => ({ ...r, bout: b }))
  );

  const totals = allReceipts.reduce<Record<string, number>>((acc, r) => {
    acc[r.currency] = (acc[r.currency] || 0) + r.amount;
    return acc;
  }, {});

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:bg-[var(--fc-surface-alt)]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{COPY.nav.backToTrips}</span>
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
            {COPY.receipts.title}
          </h1>
          <p className="text-base text-[var(--fc-muted)]">
            All meal, hotel, and taxi receipts saved across your trips.
          </p>
        </div>

        <div className="sm:text-right">
          <div className="text-sm font-medium text-[var(--fc-muted)]">
            Total saved
          </div>
          {Object.keys(totals).length === 0 ? (
            <div className="font-mono text-2xl font-bold text-[var(--fc-success)] tabular-nums">
              0.00
            </div>
          ) : (
            Object.entries(totals).map(([cur, amt]) => (
              <div
                key={cur}
                className="font-mono text-2xl font-bold text-[var(--fc-success)] tabular-nums"
              >
                {cur} {amt.toFixed(2)}
              </div>
            ))
          )}
        </div>
      </div>

      {allReceipts.length === 0 ? (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-8 flex items-center gap-4 shadow-sm">
          <GeraldMascot size="sm" mood="gentle" />
          <p className="text-base text-[var(--fc-muted)]">
            {COPY.receipts.empty}
          </p>
        </div>
      ) : (
        <motion.div
          className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl divide-y divide-[var(--fc-border)] shadow-sm"
          initial={reducedMotion ? false : 'hidden'}
          animate="visible"
          variants={containerVariants}
        >
          {allReceipts.map((r) => (
            <motion.div
              key={r.id}
              variants={itemVariants}
              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-base font-bold text-[var(--fc-text)] truncate">
                  {r.description}
                </div>
                <div className="text-sm text-[var(--fc-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{r.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatPlainDate(r.date)}</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenBout(r.bout.id)}
                    className="font-semibold text-[var(--fc-primary)] hover:underline"
                  >
                    Open {r.bout.flightNumber} ({r.bout.origin.iata} →{' '}
                    {r.bout.destination.iata})
                  </button>
                </div>
              </div>
              <div className="font-mono text-base font-bold text-[var(--fc-text)] tabular-nums shrink-0">
                {r.currency} {r.amount.toFixed(2)}
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
};

export const RulesPage: React.FC<{ onGoBouts: () => void }> = ({
  onGoBouts,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.05, 0.03);
  const itemVariants = getStaggerItemVariants(reducedMotion, 12);
  const tipsReadAloud = `${COPY.landing.tipsTitle}. ${COPY.rules.join(' ')}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <GeraldMascot size="md" mood="gentle" />
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
              {COPY.landing.tipsTitle}
            </h1>
            <p className="text-base text-[var(--fc-muted)] mt-1">
              {COPY.landing.tipsSubtitle}
            </p>
          </div>
        </div>
        <ReadAloudButton
          speechId="tips-page-all"
          text={tipsReadAloud}
          className="self-start shrink-0"
        />
      </div>

      <motion.div
        className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl divide-y divide-[var(--fc-border)] shadow-sm"
        initial={reducedMotion ? false : 'hidden'}
        animate="visible"
        variants={containerVariants}
      >
        {COPY.rules.map((rule, idx) => (
          <motion.div
            key={idx}
            variants={itemVariants}
            className="p-5 flex items-baseline gap-4"
          >
            <span className="font-mono text-sm font-bold text-[var(--fc-primary)] tabular-nums shrink-0">
              {idx + 1}.
            </span>
            <span className="text-base font-medium text-[var(--fc-text)] leading-relaxed">
              {rule}
            </span>
          </motion.div>
        ))}
      </motion.div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onGoBouts}
          className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-base font-bold inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{COPY.nav.backToTrips}</span>
        </button>
      </div>
    </div>
  );
};

export const GeneralHelpPage: React.FC<{
  bouts: Bout[];
  onOpenTripHelp: (boutId: string) => void;
  onAddTrip: () => void;
  onTrySample: () => void;
}> = ({ bouts, onOpenTripHelp, onAddTrip, onTrySample }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.055, 0.03);
  const itemVariants = getStaggerItemVariants(reducedMotion, 12);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div className="flex items-start gap-4">
        <GeraldMascot size="md" mood="gentle" />
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--fc-text)]">
            {COPY.tripTabs.help}
          </h1>
          <p className="text-base text-[var(--fc-muted)] mt-1">
            {COPY.helpChat.subtitle}
          </p>
        </div>
      </div>

      {bouts.length > 0 ? (
        <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold text-[var(--fc-text)]">
            Choose a trip to get help with
          </h2>
          <motion.div
            className="space-y-3"
            initial={reducedMotion ? false : 'hidden'}
            animate="visible"
            variants={containerVariants}
          >
            {bouts.map((b) => (
              <motion.button
                key={b.id}
                variants={itemVariants}
                type="button"
                onClick={() => onOpenTripHelp(b.id)}
                className="w-full min-h-[56px] p-4 rounded-xl bg-[var(--fc-surface-alt)] hover:opacity-90 border border-[var(--fc-border)] flex items-center justify-between gap-3 text-left transition-opacity"
              >
                <div>
                  <div className="text-base font-bold text-[var(--fc-text)]">
                    {b.flightNumber}: {b.origin.city} ({b.origin.iata}) →{' '}
                    {b.destination.city} ({b.destination.iata})
                  </div>
                  <div className="text-sm text-[var(--fc-muted)]">
                    {formatPlainDate(b.date)} · {COPY.statusLabels[b.status]}
                  </div>
                </div>
                <span className="text-sm font-bold text-[var(--fc-primary)] inline-flex items-center gap-1 shrink-0">
                  <span>Open help</span>
                  <ArrowRight className="w-4 h-4" />
                </span>
              </motion.button>
            ))}
          </motion.div>
        </section>
      ) : (
        <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-start gap-3">
            <HelpCircle className="w-6 h-6 text-[var(--fc-primary)] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-[var(--fc-text)]">
                Add a flight first for personal step-by-step help
              </h2>
              <p className="text-base text-[var(--fc-muted)] leading-relaxed">
                Once you add a trip (or load a sample trip), you can ask questions like "Am I owed money?" or "What should I do right now?" and get clear answers based on your exact flight.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={onAddTrip}
              className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-base font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{COPY.dashboard.ctaAdd}</span>
            </button>
            <button
              type="button"
              onClick={onTrySample}
              className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-[var(--fc-text)] rounded-xl text-base font-semibold inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[var(--fc-primary)]" />
              <span>{COPY.dashboard.ctaSample}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
