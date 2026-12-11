import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { FC_EASE } from '../lib/motion';

interface BurstPlane {
  id: number;
  x: number;
  y: number;
  flipX: boolean;
}

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="tab"], [role="menuitem"], [role="dialog"], [aria-modal="true"], summary, [contenteditable="true"]';

const CloudSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 220 96"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M44 82h132c19.9 0 36-15.2 36-34 0-17.1-13.2-31.3-30.5-33.6C174.6 6 161.2 0 146 0c-19.5 0-36.4 11.4-44.3 27.9C95.4 23.6 87.8 21 79.5 21 59.3 21 43 36.8 42.5 56.4 24.4 58.6 10 71.1 10 82h34Z" />
  </svg>
);

const SmallCoralPlane: React.FC<{ className?: string }> = ({
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path
      d="M25.5 4.2L3.1 13.1C2.3 13.4 2.4 14.5 3.2 14.8L9.5 16.9L21.3 8.1L12.3 18L19.9 21.9C20.7 22.3 21.6 21.9 21.9 21L26.5 5.4C26.7 4.7 26.1 4 25.5 4.2Z"
      fill="#FF6B5B"
    />
  </svg>
);

interface InteractiveSkyBackgroundProps {
  isDark: boolean;
}

export const InteractiveSkyBackground: React.FC<
  InteractiveSkyBackgroundProps
> = ({ isDark }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const [bursts, setBursts] = useState<BurstPlane[]>([]);
  const nextIdRef = useRef(1);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springX = useSpring(rawX, { stiffness: 45, damping: 18, mass: 0.8 });
  const springY = useSpring(rawY, { stiffness: 45, damping: 18, mass: 0.8 });

  const farX = useTransform(springX, [-1, 1], [-14, 14]);
  const farY = useTransform(springY, [-1, 1], [-10, 10]);
  const nearX = useTransform(springX, [-1, 1], [-26, 26]);
  const nearY = useTransform(springY, [-1, 1], [-18, 18]);

  const removeBurst = useCallback((id: number) => {
    setBursts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Desktop mouse move + mobile touch parallax
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;

    const handlePointerMove = (e: PointerEvent) => {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = Math.max(-1, Math.min(1, (e.clientX / vw) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (e.clientY / vh) * 2 - 1));
      rawX.set(nx);
      rawY.set(ny);
    };

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma !== 'number' && typeof e.beta !== 'number') return;
      const nx =
        typeof e.gamma === 'number'
          ? Math.max(-1, Math.min(1, e.gamma / 30))
          : 0;
      const ny =
        typeof e.beta === 'number'
          ? Math.max(-1, Math.min(1, (e.beta - 35) / 30))
          : 0;
      rawX.set(nx);
      rawY.set(ny);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('deviceorientation', handleOrientation, {
      passive: true,
    });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [reducedMotion, rawX, rawY]);

  // Spawn a small coral plane when clicking/tapping empty non-interactive background
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(INTERACTIVE_SELECTOR)) return;

      const id = nextIdRef.current++;
      const flipX = e.clientX > window.innerWidth * 0.65;
      setBursts((prev) =>
        [...prev.slice(-5), { id, x: e.clientX, y: e.clientY, flipX }]
      );
    };

    window.addEventListener('pointerdown', handlePointerDown, {
      passive: true,
    });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [reducedMotion]);

  const cloudColor = isDark
    ? 'text-slate-300/[0.045]'
    : 'text-slate-600/[0.055]';
  const pathStroke = isDark
    ? 'rgba(255, 107, 91, 0.22)'
    : 'rgba(255, 107, 91, 0.28)';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Far Cloud Layer */}
      <motion.div
        style={reducedMotion ? undefined : { x: farX, y: farY }}
        className="absolute inset-0 will-change-transform"
      >
        <div
          className={`absolute top-[9%] left-0 ${cloudColor}`}
          style={
            reducedMotion
              ? { transform: 'translate3d(14vw, 0, 0)' }
              : {
                  animation: 'fc-cloud-drift-slow 58s linear infinite',
                  animationDelay: '-12s',
                }
          }
        >
          <CloudSvg className="w-48 sm:w-64 h-auto" />
        </div>

        <div
          className={`absolute top-[42%] left-0 ${cloudColor}`}
          style={
            reducedMotion
              ? { transform: 'translate3d(68vw, 0, 0)' }
              : {
                  animation: 'fc-cloud-drift-slow 72s linear infinite',
                  animationDelay: '-38s',
                }
          }
        >
          <CloudSvg className="w-56 sm:w-72 h-auto" />
        </div>

        <div
          className={`absolute bottom-[14%] left-0 ${cloudColor}`}
          style={
            reducedMotion
              ? { transform: 'translate3d(26vw, 0, 0)' }
              : {
                  animation: 'fc-cloud-drift-slow 64s linear infinite',
                  animationDelay: '-25s',
                }
          }
        >
          <CloudSvg className="w-40 sm:w-56 h-auto" />
        </div>
      </motion.div>

      {/* Near Layer: Subtle Dotted Flight Paths + Ambient Coral Planes */}
      <motion.div
        style={reducedMotion ? undefined : { x: nearX, y: nearY }}
        className="absolute inset-0 will-change-transform"
      >
        {/* Subtle low-contrast curved flight arcs */}
        <svg
          className="absolute inset-0 w-full h-full opacity-60"
          preserveAspectRatio="none"
          viewBox="0 0 1200 800"
          fill="none"
        >
          <path
            d="M -60 220 Q 380 90 1260 190"
            stroke={pathStroke}
            strokeWidth="1.6"
            strokeDasharray="6 9"
          />
          <path
            d="M -80 610 Q 520 460 1280 560"
            stroke={pathStroke}
            strokeWidth="1.6"
            strokeDasharray="6 9"
          />
        </svg>

        {!reducedMotion && (
          <>
            <div
              className="absolute top-[22%] left-0 opacity-35"
              style={{
                animation: 'fc-plane-glide 28s linear infinite',
                animationDelay: '-6s',
              }}
            >
              <SmallCoralPlane className="w-5 h-5" />
            </div>

            <div
              className="absolute top-[64%] left-0 opacity-30"
              style={{
                animation: 'fc-plane-glide 36s linear infinite',
                animationDelay: '-21s',
              }}
            >
              <SmallCoralPlane className="w-6 h-6" />
            </div>
          </>
        )}
      </motion.div>

      {/* Interactive Click/Tap Coral Plane Bursts */}
      <AnimatePresence>
        {!reducedMotion &&
          bursts.map((burst) => {
            const dir = burst.flipX ? -1 : 1;
            return (
              <motion.div
                key={burst.id}
                className="fixed left-0 top-0 pointer-events-none will-change-transform"
                style={{
                  left: burst.x,
                  top: burst.y,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {/* Dotted curve trailing out from the tap/click point */}
                <motion.svg
                  viewBox="0 0 180 110"
                  fill="none"
                  className="w-40 h-24 -translate-y-20 overflow-visible"
                  style={{
                    transform: burst.flipX ? 'scaleX(-1)' : undefined,
                    marginLeft: burst.flipX ? '-155px' : '0px',
                  }}
                  initial={{ opacity: 0.7 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 1.45, ease: FC_EASE }}
                >
                  <path
                    d="M 4 98 Q 68 18 168 12"
                    stroke="#FF6B5B"
                    strokeOpacity="0.48"
                    strokeWidth="2"
                    strokeDasharray="5 6"
                    strokeLinecap="round"
                  />
                </motion.svg>

                {/* Coral plane flying along that curved path */}
                <motion.div
                  className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                  initial={{ x: 0, y: 0, scale: 0.75, rotate: dir > 0 ? -24 : -156, opacity: 0.95 }}
                  animate={{
                    x: [0, 52 * dir, 114 * dir, 168 * dir],
                    y: [0, -48, -78, -86],
                    scale: [0.75, 1.05, 0.95, 0.7],
                    rotate:
                      dir > 0 ? [-24, -14, -4, 4] : [-156, -166, -176, -184],
                    opacity: [0.95, 0.95, 0.75, 0],
                  }}
                  transition={{
                    duration: 1.4,
                    times: [0, 0.35, 0.72, 1],
                    ease: FC_EASE,
                  }}
                  onAnimationComplete={() => removeBurst(burst.id)}
                >
                  <SmallCoralPlane className="w-6 h-6" />
                </motion.div>
              </motion.div>
            );
          })}
      </AnimatePresence>
    </div>
  );
};
