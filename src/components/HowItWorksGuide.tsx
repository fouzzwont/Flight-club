import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { COPY } from '../lib/copy';
import {
  getStaggerContainerVariants,
  getStaggerItemVariants,
} from '../lib/motion';

const StepIllustration: React.FC<{ stepIndex: number }> = ({ stepIndex }) => {
  if (stepIndex === 0) {
    // Simple boarding pass & airplane illustration
    return (
      <svg
        viewBox="0 0 80 56"
        fill="none"
        className="w-16 h-12 shrink-0"
        aria-hidden="true"
      >
        <rect
          x="6"
          y="8"
          width="68"
          height="40"
          rx="8"
          className="fill-amber-50 dark:fill-amber-950/40 stroke-amber-600 dark:stroke-amber-400"
          strokeWidth="2"
        />
        <line
          x1="50"
          y1="10"
          x2="50"
          y2="46"
          className="stroke-amber-400 dark:stroke-amber-600"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <path
          d="M18 28 L34 28 M29 22 L35 28 L29 34"
          className="stroke-slate-800 dark:stroke-slate-100"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="56"
          y="20"
          width="10"
          height="16"
          rx="2"
          className="fill-amber-600 dark:fill-amber-400"
        />
      </svg>
    );
  }

  if (stepIndex === 1) {
    // Simple checklist / compass steps illustration
    return (
      <svg
        viewBox="0 0 80 56"
        fill="none"
        className="w-16 h-12 shrink-0"
        aria-hidden="true"
      >
        <rect
          x="10"
          y="6"
          width="60"
          height="44"
          rx="8"
          className="fill-emerald-50 dark:fill-emerald-950/40 stroke-emerald-700 dark:stroke-emerald-400"
          strokeWidth="2"
        />
        <path
          d="M21 20 L25 24 L32 16"
          className="stroke-emerald-700 dark:stroke-emerald-400"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="38"
          y1="20"
          x2="58"
          y2="20"
          className="stroke-slate-800 dark:stroke-slate-200"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M21 36 L25 40 L32 32"
          className="stroke-emerald-700 dark:stroke-emerald-400"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="38"
          y1="36"
          x2="54"
          y2="36"
          className="stroke-slate-800 dark:stroke-slate-200"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Receipt & letter envelope illustration
  return (
    <svg
      viewBox="0 0 80 56"
      fill="none"
      className="w-16 h-12 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="10"
        y="10"
        width="60"
        height="36"
        rx="7"
        className="fill-sky-50 dark:fill-sky-950/40 stroke-sky-700 dark:stroke-sky-400"
        strokeWidth="2"
      />
      <path
        d="M12 14 L40 31 L68 14"
        className="stroke-sky-700 dark:stroke-sky-400"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const HowItWorksGuide: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const containerVariants = getStaggerContainerVariants(reducedMotion, 0.08, 0.05);
  const itemVariants = getStaggerItemVariants(reducedMotion, 14);

  return (
    <section
      aria-label={COPY.landing.howItWorksTitle}
      className={`bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl ${
        compact ? 'p-5' : 'p-6 sm:p-7'
      } shadow-sm`}
    >
      <div className="mb-5">
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--fc-text)]">
          {COPY.landing.howItWorksTitle}
        </h2>
        <p className="text-sm sm:text-base text-[var(--fc-muted)] mt-1">
          {COPY.landing.howItWorksSubtitle}
        </p>
      </div>

      <motion.div
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
        initial={reducedMotion ? false : 'hidden'}
        animate="visible"
        variants={containerVariants}
      >
        {COPY.landing.howItWorksSteps.map((step, index) => (
          <motion.div
            key={step.num}
            variants={itemVariants}
            className="bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-block px-2.5 py-1 rounded-lg bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] text-[var(--fc-primary)] text-xs font-bold">
                {step.num}
              </span>
              <StepIllustration stepIndex={index} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--fc-text)]">
                {step.title}
              </h3>
              <p className="text-sm text-[var(--fc-muted)] mt-1 leading-relaxed">
                {step.detail}
              </p>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
};
