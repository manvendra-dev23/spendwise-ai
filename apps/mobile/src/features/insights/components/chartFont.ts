import { useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { matchFont } from 'react-native-skia';

const BASE_SIZE = 11;
/** Axis labels grow with the system text size, up to this, so they still fit the axis. */
const MAX_SCALE = 1.5;

/**
 * Axis label font: the platform's system font through Skia (no font file to
 * bundle). Skia draws its own text, so it doesn't follow the system text size
 * by itself: scale it here.
 */
export function useChartFont() {
  const { fontScale } = useWindowDimensions();
  const size = Math.round(BASE_SIZE * Math.min(Math.max(fontScale, 1), MAX_SCALE));
  return useMemo(
    () =>
      matchFont({
        fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }),
        fontSize: size,
      }),
    [size],
  );
}
