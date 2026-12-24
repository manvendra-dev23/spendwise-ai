import { useEffect } from 'react';
import { Linking, Platform, Settings } from 'react-native';
import { deepLink } from './linking';

const KEY = 'pendingShortcut';

/**
 * iOS home-screen quick actions. SceneDelegate.swift writes the requested path
 * to NSUserDefaults; React Native's `Settings` API reads it at start-up (cold
 * launch) and watches it (app already running). It's then opened as a normal
 * deep link. Android shortcuts are plain deep-link intents and need none of this.
 */
export function useIosQuickActions(ready: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'ios' || !ready) return;
    const consume = () => {
      const path = Settings.get(KEY) as string | null | undefined;
      if (!path) return;
      Settings.set({ [KEY]: '' });
      Linking.openURL(deepLink(path)).catch(() => {});
    };
    consume();
    const watchId = Settings.watchKeys(KEY, consume);
    return () => Settings.clearWatch(watchId);
  }, [ready]);
}
