import type { colorTokenNames } from './tokenNames';

export type ColorToken = (typeof colorTokenNames)[number];
export type Palette = Record<ColorToken, string>;
export type Scheme = 'light' | 'dark';

/** Single source of truth for colours (hex). Tailwind reads them as CSS variables. */
export const palettes: Record<Scheme, Palette> = {
  // "Ledger": warm paper, ink text, one deep money-green accent. Red is kept for
  // over-budget/destructive only, amber for warnings, so colour always means something.
  light: {
    background: '#F6F5F1',
    surface: '#FFFFFF',
    'surface-muted': '#EFEDE7',
    border: '#E6E3DC',
    foreground: '#1A1C1A',
    muted: '#686B66',
    primary: '#1E6B4E',
    'primary-foreground': '#FFFFFF',
    success: '#2D7751',
    warning: '#995C0F',
    danger: '#C23B2F',
  },
  dark: {
    background: '#121412',
    surface: '#1B1E1B',
    'surface-muted': '#252925',
    border: '#2C312C',
    foreground: '#ECEDEA',
    muted: '#9A9F98',
    primary: '#4FB58A',
    'primary-foreground': '#0C1A13',
    success: '#5FC08A',
    warning: '#E0A43A',
    danger: '#EF6A5F',
  },
};

/** "#7C6CF2" → "124 108 242" (format Tailwind's `rgb(var(--x) / <alpha-value>)` expects). */
export function hexToRgbChannels(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match?.[1]) {
    throw new Error(`Invalid hex colour: ${hex}`);
  }
  const hex6 = match[1];
  return [0, 2, 4].map(i => parseInt(hex6.slice(i, i + 2), 16)).join(' ');
}

export function toCssVariables(palette: Palette): Record<`--color-${ColorToken}`, string> {
  const entries = Object.entries(palette).map(([token, hex]) => [
    `--color-${token}`,
    hexToRgbChannels(hex),
  ]);
  return Object.fromEntries(entries) as Record<`--color-${ColorToken}`, string>;
}
