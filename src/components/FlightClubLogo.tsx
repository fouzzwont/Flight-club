import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { FC_EASE, FC_OVERSHOOT_EASE } from '../lib/motion';

interface FlightClubLogoProps {
  variant?: 'splash' | 'header';
  layoutId?: string;
  isDarkSurface?: boolean;
  wiggleActive?: boolean;
  className?: string;
}

const PaperPlaneSvg: React.FC<{ className?: string }> = ({
  className = 'w-7 h-7',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M29.2 4.6L3.4 14.9C2.5 15.3 2.5 16.6 3.5 16.9L10.7 19.3L24.5 9.1L13.9 20.5L22.8 25.1C23.7 25.6 24.8 25.1 25.1 24.1L30.4 5.9C30.6 5.1 29.9 4.3 29.2 4.6Z"
      fill="#FF6B5B"
    />
    <path d="M13.9 20.5L13.2 26.8L17.4 22.3" fill="#E05344" />
  </svg>
);

export const FlightClubLogo: React.FC<FlightClubLogoProps> = ({
  variant = 'header',
  layoutId,
  isDarkSurface = false,
  wiggleActive = false,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const isSplash = variant === 'splash';

  const flightTextColor = isSplash
    ? isDarkSurface
      ? 'text-[#F8FAFC]'
      : 'text-[#0F172A]'
    : 'text-[var(--fc-text)]';

  return (
    <motion.div
      layoutId={reducedMotion ? undefined : layoutId}
      layout={!reducedMotion}
      transition={{ duration: 0.55, ease: FC_EASE }}
      className={`relative inline-flex items-center select-none ${
        isSplash ? 'gap-2.5 sm:gap-3' : 'gap-1.5'
      } ${className}`}
    >
      {/* Swooping coral paper plane across the top of the splash logo */}
      {isSplash && !reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -top-6 -translate-x-1/2 z-20"
          initial={{ x: -96, y: 20, rotate: -22, opacity: 0, scale: 0.75 }}
          animate={{
            x: [-96, -24, 38, 108],
            y: [20, -26, -22, 8],
            rotate: [-22, -4, 14, 28],
            opacity: [0, 1, 1, 0],
            scale: [0.75, 1.05, 1, 0.8],
          }}
          transition={{
            delay: 0.88,
            duration: 0.95,
            times: [0, 0.25, 0.72, 1],
            ease: FC_EASE,
          }}
        >
          <PaperPlaneSvg className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow-sm" />
        </motion.div>
      )}

      {/* "Flight" word */}
      {isSplash && !reducedMotion ? (
        <motion.span
          className={`font-logo font-extrabold tracking-tight leading-none text-4xl sm:text-6xl ${flightTextColor}`}
          initial={{ x: -42, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.6, ease: FC_EASE }}
        >
          Flight
        </motion.span>
      ) : (
        <span
          className={`font-logo font-extrabold tracking-tight leading-none ${
            isSplash ? 'text-4xl sm:text-6xl' : 'text-xl sm:text-2xl'
          } ${flightTextColor}`}
        >
          Flight
        </span>
      )}

      {/* Coral "Club" pill with dark navy text */}
      {isSplash && !reducedMotion ? (
        <motion.span
          className="font-logo font-extrabold tracking-tight leading-none text-4xl sm:text-6xl px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-[#FF6B5B] text-[#0F172A] shadow-sm inline-block origin-center"
          initial={{ scale: 0.35, rotate: -14, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{
            delay: 0.45,
            duration: 0.6,
            ease: FC_OVERSHOOT_EASE,
          }}
        >
          <motion.span
            className="inline-block"
            animate={
              wiggleActive
                ? {
                    rotate: [0, -5, 5, -3, 0],
                    scale: [1, 1.04, 1.04, 1.01, 1],
                  }
                : { rotate: 0, scale: 1 }
            }
            transition={
              wiggleActive
                ? {
                    delay: 1.95,
                    duration: 0.55,
                    repeat: Infinity,
                    repeatDelay: 2.3,
                    ease: 'easeInOut',
                  }
                : { duration: 0.2 }
            }
          >
            Club
          </motion.span>
        </motion.span>
      ) : (
        <span
          className={`font-logo font-extrabold tracking-tight leading-none bg-[#FF6B5B] text-[#0F172A] inline-block ${
            isSplash
              ? 'text-4xl sm:text-6xl px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl'
              : 'text-xl sm:text-2xl px-2.5 py-0.5 rounded-xl'
          }`}
        >
          Club
        </span>
      )}
    </motion.div>
  );
};
