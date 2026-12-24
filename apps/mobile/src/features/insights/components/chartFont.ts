import { Platform } from 'react-native';
import { matchFont } from 'react-native-skia';

/** Axis labels: the platform's system font through Skia (no font file to bundle). */
export const chartFont = matchFont({
  fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }),
  fontSize: 11,
});
