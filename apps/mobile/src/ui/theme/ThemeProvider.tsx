import React, { createContext, useContext, useMemo } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { vars } from 'nativewind';
import { palettes, toCssVariables, type Palette, type Scheme } from './palette';

interface ThemeValue {
  scheme: Scheme;
  palette: Palette;
}

const ThemeContext = createContext<ThemeValue>({ scheme: 'dark', palette: palettes.dark });

/**
 * Follows the system light/dark setting (dark-first: "no preference" → dark) and
 * exposes the palette two ways:
 *  - CSS variables for NativeWind classNames (`bg-surface`, `text-muted`…)
 *  - plain hex values via `useTheme()` for things that need a JS colour
 *    (icons, navigation theme, StatusBar).
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme: Scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const palette = palettes[scheme];
  const cssVars = useMemo(() => vars(toCssVariables(palette)), [palette]);
  const value = useMemo(() => ({ scheme, palette }), [scheme, palette]);

  return (
    <ThemeContext.Provider value={value}>
      <View style={[styles.root, cssVars]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
