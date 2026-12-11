import { describe, expect, it } from 'vitest';
import {
  THEME_OPTIONS,
  getContrastRatio,
  normalizeTheme,
} from '../themes';

describe('themes palette and WCAG AA contrast', () => {
  it('verifies all 5 themes meet >= 4.5:1 WCAG AA contrast across text, buttons, and status tokens', () => {
    expect(THEME_OPTIONS).toHaveLength(5);

    for (const palette of THEME_OPTIONS) {
      expect(getContrastRatio(palette.text, palette.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.text, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.text, palette.surfaceAlt)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.muted, palette.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.muted, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.primaryFg, palette.primary)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.primary, palette.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.primary, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.accentFg, palette.accent)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.success, palette.successBg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.success, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.warning, palette.warningBg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.warning, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.danger, palette.dangerBg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(palette.danger, palette.surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('normalizes legacy light/dark theme values safely to calm_blue and night', () => {
    expect(normalizeTheme('light')).toBe('calm_blue');
    expect(normalizeTheme('dark')).toBe('night');
    expect(normalizeTheme('sunrise')).toBe('sunrise');
    expect(normalizeTheme('lagoon')).toBe('lagoon');
    expect(normalizeTheme('boarding_pass')).toBe('boarding_pass');
    expect(normalizeTheme('night')).toBe('night');
    expect(normalizeTheme('unknown_value')).toBe('calm_blue');
  });
});
