import { trigger } from 'react-native-haptic-feedback';

const options = { enableVibrateFallback: false, ignoreAndroidSystemSettings: false };

/** Small, named haptic cues so the voice flow can be felt without looking. */
export const haptics = {
  listen: () => trigger('impactMedium', options),
  heard: () => trigger('selection', options),
  saved: () => trigger('notificationSuccess', options),
  problem: () => trigger('notificationError', options),
};
