export type HapticStyle = 'light' | 'medium' | 'success';

/**
 * Fires gentle vibration feedback on phones that support the Web Vibration API.
 * Safe no-op on desktop browsers or devices with vibration disabled.
 */
export function triggerHaptic(style: HapticStyle = 'light'): void {
  try {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.vibrate !== 'function'
    ) {
      return;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (style === 'light') {
      navigator.vibrate(10);
    } else if (style === 'medium') {
      navigator.vibrate(20);
    } else {
      navigator.vibrate([15, 40, 25]);
    }
  } catch {
    // Ignore haptic API restrictions on unsupported browsers
  }
}
