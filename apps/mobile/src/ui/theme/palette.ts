import type { colorTokenNames } from './tokenNames';

export type ColorToken = (typeof colorTokenNames)[number];
export type Palette = Record<ColorToken, string>;
export type Scheme = 'light' | 'dark';

/** Single source of truth for colours (hex). Tailwind reads them as CSS variables. */
export const palettes: Record<Scheme, Palette> = {
  dark: {
    background: '#0B0B12',
    surface: '#16161F',
    'surface-muted': '#1F1F2B',
    border: '#2A2A38',
    foreground: '#F5F5FA',
    muted: '#9A9AB0',
    primary: '#7C6CF2',
    'primary-foreground': '#FFFFFF',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#F43F5E',
  },
  light: {
    background: '#F7F7FB',
    surface: '#FFFFFF',
    'surface-muted': '#EFEFF5',
    border: '#E3E3EC',
    foreground: '#12121A',
    muted: '#6B6B80',
    primary: '#6C5CE7',
    'primary-foreground': '#FFFFFF',
    success: '#16A34A',
    warning: '#D97706',
    danger: '#E11D48',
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
