export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export interface ThemePalette {
  mode: ResolvedTheme;
  isDark: boolean;
  // Surfaces
  page: string;
  surface: string;
  surfaceElevated: string;
  surfaceSoft: string;
  inputBg: string;
  overlay: string;
  // Borders
  border: string;
  borderStrong: string;
  divider: string;
  // Text
  text: string;
  textSoft: string;
  muted: string;
  faint: string;
  // Brand / Accent (Black-Gold aligned with 主站)
  accent: string;
  accentPressed: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  // Semantic
  success: string;
  successSoft: string;
  successBorder: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  info: string;
  infoSoft: string;
  infoBorder: string;
  // Chart
  chartLine: string;
  chartFillTop: string;
  chartFillBottom: string;
  chartGrid: string;
  // Tab bar
  tabBarBg: string;
  tabBarBorder: string;
  tabActive: string;
  tabInactive: string;
}

export const darkPalette: ThemePalette = {
  mode: 'dark',
  isDark: true,
  page: '#0E1014',
  surface: '#161920',
  surfaceElevated: '#1D212B',
  surfaceSoft: '#1B1F27',
  inputBg: '#12151B',
  overlay: 'rgba(0, 0, 0, 0.72)',
  border: '#262B36',
  borderStrong: '#343B4A',
  divider: '#20242E',
  text: '#F3F4F6',
  textSoft: '#D1D5DB',
  muted: '#8B94A5',
  faint: '#636B7A',
  accent: '#D9A74A',
  accentPressed: '#C49237',
  accentSoft: 'rgba(217, 167, 74, 0.14)',
  accentBorder: 'rgba(217, 167, 74, 0.34)',
  accentText: '#14120D',
  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.14)',
  successBorder: 'rgba(52, 211, 153, 0.30)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.14)',
  warningBorder: 'rgba(245, 158, 11, 0.32)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.14)',
  dangerBorder: 'rgba(248, 113, 113, 0.34)',
  info: '#60A5FA',
  infoSoft: 'rgba(96, 165, 250, 0.14)',
  infoBorder: 'rgba(96, 165, 250, 0.30)',
  chartLine: '#D9A74A',
  chartFillTop: 'rgba(217, 167, 74, 0.30)',
  chartFillBottom: 'rgba(217, 167, 74, 0.01)',
  chartGrid: 'rgba(255, 255, 255, 0.06)',
  tabBarBg: '#12151B',
  tabBarBorder: '#232833',
  tabActive: '#D9A74A',
  tabInactive: '#6E7788',
};

export const lightPalette: ThemePalette = {
  mode: 'light',
  isDark: false,
  page: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSoft: '#EEF2F6',
  inputBg: '#EEF2F6',
  overlay: 'rgba(15, 23, 42, 0.48)',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  divider: '#EDF2F7',
  text: '#111827',
  textSoft: '#374151',
  muted: '#64748B',
  faint: '#94A3B8',
  accent: '#B88326',
  accentPressed: '#9E6F1D',
  accentSoft: 'rgba(184, 131, 38, 0.12)',
  accentBorder: 'rgba(184, 131, 38, 0.30)',
  accentText: '#FFFFFF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  successBorder: '#BBF7D0',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  warningBorder: '#FDE68A',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  dangerBorder: '#FECACA',
  info: '#2563EB',
  infoSoft: '#DBEAFE',
  infoBorder: '#BFDBFE',
  chartLine: '#B88326',
  chartFillTop: 'rgba(184, 131, 38, 0.24)',
  chartFillBottom: 'rgba(184, 131, 38, 0.02)',
  chartGrid: 'rgba(15, 23, 42, 0.06)',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  tabActive: '#B88326',
  tabInactive: '#94A3B8',
};

export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  full: 999,
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
} as const;

export const tabularNumberStyle = {
  fontVariant: ['tabular-nums' as const],
};
