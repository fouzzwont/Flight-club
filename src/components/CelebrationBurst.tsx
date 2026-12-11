import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { FC_OVERSHOOT_EASE } from '../lib/motion';

interface CelebrationBurstProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onDismiss: () => void;
}

const SPARKS = [
  { x: -72, y: -32, color: '#FF6B5B', delay: 0.04 },
  { x: 76, y: -28, color: '#1B7F4C', delay: 0.08 },
  { x: -54, y: 26, color: '#F59E0B', delay: 0.1 },
  { x: 58, y: 30, color: '#FF6B5B', delay: 0.12 },
  { x: 0, y: -46, color: '#38BDF8', delay: 0.06 },
];

export const CelebrationBurst: React.FC<CelebrationBurstProps> = ({
  visible,
  title,
  subtitle,
  onDismiss,
}) => {
  const reducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(onDismiss, 2600);
    return () => window.clearTimeout(timer);
  }, [visible, onDismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.96 }}
          transition={{ duration: 0.28, ease: FC_OVERSHOOT_EASE }}
          onClick={onDismiss}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] cursor-pointer"
        >
          <div className="relative bg-[var(--fc-surface)] border-2 border-[var(--fc-success-border)] rounded-2xl px-5 py-4 shadow-2xl flex items-center gap-3.5">
            {!reducedMotion &&
              SPARKS.map((s, idx) => (
                <motion.span
                  key={idx}
                  aria-hidden="true"
                  className="absolute left-9 top-1/2 w-2.5 h-2.5 rounded-full pointer-events-none"
                  style={{ backgroundColor: s.color }}
                  initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.5 }}
                  animate={{ opacity: 0, x: s.x, y: s.y, scale: 1.15 }}
                  transition={{ duration: 0.75, delay: s.delay, ease: 'easeOut' }}
                />
              ))}

            <div className="w-11 h-11 rounded-full bg-[var(--fc-success-bg)] border border-[var(--fc-success-border)] flex items-center justify-center shrink-0">
              <CheckCircle2
                className="w-6 h-6 text-[var(--fc-success)]"
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-display font-bold text-base text-[var(--fc-text)]">
                <span>{title}</span>
                <Sparkles
                  className="w-4 h-4 text-[#FF6B5B] shrink-0"
                  aria-hidden="true"
                />
              </div>
              {subtitle && (
                <p className="text-sm text-[var(--fc-muted)] mt-0.5 leading-snug">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
