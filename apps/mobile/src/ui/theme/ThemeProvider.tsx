import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Appearance, StyleSheet, useColorScheme, View } from 'react-native';
import { vars } from 'nativewind';
import { useSettingsStore } from '../../features/settings/store';
import { palettes, toCssVariables, type Palette, type Scheme } from './palette';

interface ThemeValue {
  scheme: Scheme;
  palette: Palette;
}

const ThemeContext = createContext<ThemeValue>({ scheme: 'light', palette: palettes.light });

/**
 * Light by default; Settings can switch to dark or "match system".
 * Exposes the palette two ways:
 *  - CSS variables for NativeWind classNames (`bg-surface`, `text-muted`…)
 *  - plain hex values via `useTheme()` for things that need a JS colour
 *    (icons, charts, navigation theme, StatusBar).
 * It also tells the OS (`Appearance.setColorScheme`), so native pieces we don't
 * draw ourselves (keyboard, switches, alerts, the Android window) match the app.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const preference = useSettingsStore(state => state.theme);

  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);

  const system = useColorScheme();
  const scheme: Scheme =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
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
