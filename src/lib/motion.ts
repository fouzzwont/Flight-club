import { Variants } from 'motion/react';

export const FC_EASE = [0.22, 1, 0.36, 1] as const;
export const FC_OVERSHOOT_EASE = [0.34, 1.56, 0.64, 1] as const;

export function getPageSlideVariants(reducedMotion: boolean): Variants {
  if (reducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: {
        opacity: 1,
        transition: { duration: 0.2 },
      },
      exit: {
        opacity: 0,
        transition: { duration: 0.16 },
      },
    };
  }

  return {
    initial: (direction: number) => ({
      opacity: 0,
      x: direction >= 0 ? 32 : -32,
    }),
    animate: {
      opacity: 1,
      x: 0,
      transition: {
        duration: 0.3,
        ease: FC_EASE,
      },
    },
    exit: (direction: number) => ({
      opacity: 0,
      x: direction >= 0 ? -24 : 24,
      transition: {
        duration: 0.22,
        ease: FC_EASE,
      },
    }),
  };
}

export function getStaggerContainerVariants(
  reducedMotion: boolean,
  staggerChildren = 0.06,
  delayChildren = 0.04
): Variants {
  if (reducedMotion) {
    return {
      hidden: { opacity: 0 },
      visible: {
        opacity: 1,
        transition: { duration: 0.2 },
      },
    };
  }

  return {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren,
        delayChildren,
      },
    },
  };
}

export function getStaggerItemVariants(
  reducedMotion: boolean,
  distance = 14
): Variants {
  if (reducedMotion) {
    return {
      hidden: { opacity: 0 },
      visible: {
        opacity: 1,
        transition: { duration: 0.2 },
      },
    };
  }

  return {
    hidden: { opacity: 0, y: distance },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.32,
        ease: FC_EASE,
      },
    },
  };
}
