import { DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';
import type { Palette, Scheme } from '../ui/theme/palette';

/** Maps our palette onto React Navigation's theme (headers, tab bar, backgrounds). */
export function createNavigationTheme(scheme: Scheme, palette: Palette): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: palette.primary,
      background: palette.background,
      card: palette.surface,
      text: palette.foreground,
      border: palette.border,
      notification: palette.danger,
    },
  };
}
