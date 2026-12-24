import { Platform, type TextStyle } from 'react-native';

/**
 * Equal-width digits so amounts line up in lists. iOS only: Android's Roboto
 * also widens the comma and period under `tnum`, which renders "₹3 , 435".
 */
export const tabularNums: TextStyle | undefined =
  Platform.OS === 'ios' ? { fontVariant: ['tabular-nums'] } : undefined;

/**
 * Caps for text that is already large. Body text scales fully with the system
 * text size (Dynamic Type / Android font size); display text scales less, as
 * Apple's HIG suggests, so a 28 pt title doesn't become 90 pt and crowd out
 * the content people turned the setting up to read.
 */
export const fontScaleCap = {
  /** Screen titles (28 pt). */
  title: 1.5,
  /** Hero amounts (34 pt+); they also shrink to fit on one line. */
  hero: 1.6,
  /** Labels inside a fixed-size shape (progress ring); the shape has its own spoken label. */
  inShape: 1.2,
  /** Tab bar labels: room for ~12 characters per tab (iOS's own tab bars don't scale at all). */
  tabLabel: 1.2,
} as const;

/** System text size at which side-by-side layouts should stack instead. */
export const LARGE_TEXT_SCALE = 1.3;
