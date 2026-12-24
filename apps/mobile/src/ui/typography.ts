import { Platform, type TextStyle } from 'react-native';

/**
 * Equal-width digits so amounts line up in lists. iOS only: Android's Roboto
 * also widens the comma and period under `tnum`, which renders "₹3 , 435".
 */
export const tabularNums: TextStyle | undefined =
  Platform.OS === 'ios' ? { fontVariant: ['tabular-nums'] } : undefined;
