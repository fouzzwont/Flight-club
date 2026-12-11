import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { COPY } from '../lib/copy';
import { FC_EASE } from '../lib/motion';
import { FlightClubLogo } from './FlightClubLogo';

interface SplashScreenProps {
  visible: boolean;
  isDark: boolean;
}

/**
 * Splash overlay showing ONLY the animated Flight Club logo and tagline.
 * When `visible` turns false, the logo immediately passes its `layoutId`
 * to the top header logo so it smoothly shrinks & glides to the top while
 * the background and tagline fade out.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  visible,
  isDark,
}) => {
  const reducedMotion = Boolean(useReducedMotion());

  return (
    <>
      {/* Fading background & tagline layer */}
      <AnimatePresence>
        {visible && (
          <motion.div
            key="fc-splash-backdrop"
            role="status"
            aria-live="polite"
            aria-label="Flight Club loading"
            className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 ${
              isDark
                ? 'bg-[#0D0F12] text-[#F8FAFC]'
                : 'bg-[#FFFFFF] text-[#0F172A]'
            }`}
            initial={{ opacity: reducedMotion ? 0 : 1 }}
            animate={{ opacity: 1 }}
            exit={{
              opacity: 0,
              transition: {
                duration: reducedMotion ? 0.22 : 0.42,
                ease: FC_EASE,
              },
            }}
          >
            <div className="flex flex-col items-center text-center gap-5 max-w-md">
              {/* Layout placeholder keeping exact spacing above tagline */}
              <div className="h-[58px] sm:h-[78px]" aria-hidden="true" />
              <motion.p
                className={`text-lg sm:text-xl font-medium tracking-tight ${
                  isDark ? 'text-slate-300' : 'text-slate-600'
                }`}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.18 } }}
                transition={{
                  delay: reducedMotion ? 0.1 : 1.35,
                  duration: reducedMotion ? 0.25 : 0.48,
                  ease: FC_EASE,
                }}
              >
                {COPY.auth.splashTagline}
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Splash Logo — hands off layoutId cleanly on unmount */}
      {visible && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[51] pointer-events-none flex flex-col items-center justify-center px-6"
        >
          <div className="flex flex-col items-center gap-5 max-w-md">
            <FlightClubLogo
              variant="splash"
              layoutId="fc-brand-logo"
              isDarkSurface={isDark}
              wiggleActive={!reducedMotion}
            />
            <p className="text-lg sm:text-xl font-medium opacity-0 select-none">
              {COPY.auth.splashTagline}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
