import { ThemeOption } from '../types/flightClub';

export interface ThemePaletteDefinition {
  id: ThemeOption;
  label: string;
  shortDescription: string;
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  primary: string;
  primaryFg: string;
  accent: string;
  accentFg: string;
  text: string;
  muted: string;
  border: string;
  tintBg: string;
  tintBorder: string;
  success: string;
  successBg: string;
  successBorder: string;
  warning: string;
  warningBg: string;
  warningBorder: string;
  danger: string;
  dangerBg: string;
  dangerBorder: string;
}

export const THEME_OPTIONS: ThemePaletteDefinition[] = [
  {
    id: 'calm_blue',
    label: 'Calm Blue',
    shortDescription: 'Soft sky blue and clear high-contrast print.',
    isDark: false,
    bg: '#F7FAFC',
    surface: '#FFFFFF',
    surfaceAlt: '#EDF3FA',
    primary: '#1E5AA8',
    primaryFg: '#FFFFFF',
    accent: '#F59E0B',
    accentFg: '#1A2433',
    text: '#1A2433',
    muted: '#5B6B7F',
    border: '#D5DFEC',
    tintBg: '#EFF5FC',
    tintBorder: '#BDD2EE',
    success: '#1B7F4C',
    successBg: '#ECFDF3',
    successBorder: '#A6DFC0',
    warning: '#B45309',
    warningBg: '#FFFBEB',
    warningBorder: '#FCD34D',
    danger: '#B42318',
    dangerBg: '#FEF2F2',
    dangerBorder: '#F5B8B3',
  },
  {
    id: 'sunrise',
    label: 'Sunrise',
    shortDescription: 'Warm morning paper with deep burnt orange.',
    isDark: false,
    bg: '#FFF8F1',
    surface: '#FFFFFF',
    surfaceAlt: '#FCEEE2',
    primary: '#C2410C',
    primaryFg: '#FFFFFF',
    accent: '#0F766E',
    accentFg: '#FFFFFF',
    text: '#2B1D14',
    muted: '#5B6B7F',
    border: '#ECD6C3',
    tintBg: '#FFF0E5',
    tintBorder: '#F5C4A1',
    success: '#1B7F4C',
    successBg: '#ECFDF3',
    successBorder: '#A6DFC0',
    warning: '#B45309',
    warningBg: '#FFFBEB',
    warningBorder: '#FCD34D',
    danger: '#B42318',
    dangerBg: '#FEF2F2',
    dangerBorder: '#F5B8B3',
  },
  {
    id: 'lagoon',
    label: 'Lagoon',
    shortDescription: 'Fresh teal and clean seafoam.',
    isDark: false,
    bg: '#F2FBFA',
    surface: '#FFFFFF',
    surfaceAlt: '#E2F4F2',
    primary: '#0F766E',
    primaryFg: '#FFFFFF',
    accent: '#F97316',
    accentFg: '#11292B',
    text: '#11292B',
    muted: '#5B6B7F',
    border: '#C6E4E0',
    tintBg: '#E8F7F5',
    tintBorder: '#A8DDD6',
    success: '#1B7F4C',
    successBg: '#ECFDF3',
    successBorder: '#A6DFC0',
    warning: '#B45309',
    warningBg: '#FFFBEB',
    warningBorder: '#FCD34D',
    danger: '#B42318',
    dangerBg: '#FEF2F2',
    dangerBorder: '#F5B8B3',
  },
  {
    id: 'boarding_pass',
    label: 'Boarding Pass',
    shortDescription: 'Classic airline navy on warm cream ticket paper.',
    isDark: false,
    bg: '#FFF9EC',
    surface: '#FFFFFF',
    surfaceAlt: '#F7EEDB',
    primary: '#0B2545',
    primaryFg: '#FFFFFF',
    accent: '#E4572E',
    accentFg: '#1B1B1B',
    text: '#1B1B1B',
    muted: '#5B6B7F',
    border: '#E5D8BF',
    tintBg: '#F4F6FA',
    tintBorder: '#C7D3E3',
    success: '#1B7F4C',
    successBg: '#ECFDF3',
    successBorder: '#A6DFC0',
    warning: '#B45309',
    warningBg: '#FFFBEB',
    warningBorder: '#FCD34D',
    danger: '#B42318',
    dangerBg: '#FEF2F2',
    dangerBorder: '#F5B8B3',
  },
  {
    id: 'night',
    label: 'Night',
    shortDescription: 'Dark slate screen for dim cabins and late gates.',
    isDark: true,
    bg: '#0F172A',
    surface: '#1E293B',
    surfaceAlt: '#263449',
    primary: '#38BDF8',
    primaryFg: '#0F172A',
    accent: '#FBBF24',
    accentFg: '#0F172A',
    text: '#F1F5F9',
    muted: '#CBD5E1',
    border: '#334155',
    tintBg: '#17283F',
    tintBorder: '#2C4A6E',
    success: '#4ADE80',
    successBg: '#102C22',
    successBorder: '#1F5A41',
    warning: '#FBBF24',
    warningBg: '#2D220D',
    warningBorder: '#694C13',
    danger: '#FCA5A5',
    dangerBg: '#36161B',
    dangerBorder: '#7D2C34',
  },
];

export const THEME_MAP: Record<ThemeOption, ThemePaletteDefinition> =
  THEME_OPTIONS.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<ThemeOption, ThemePaletteDefinition>);

export function getSystemDefaultTheme(): ThemeOption {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'night';
  }
  return 'calm_blue';
}

export function normalizeTheme(value?: string | null): ThemeOption {
  if (!value) return getSystemDefaultTheme();
  switch (value) {
    case 'calm_blue':
    case 'light':
      return 'calm_blue';
    case 'sunrise':
      return 'sunrise';
    case 'lagoon':
      return 'lagoon';
    case 'boarding_pass':
      return 'boarding_pass';
    case 'night':
    case 'dark':
      return 'night';
    default:
      return 'calm_blue';
  }
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}
