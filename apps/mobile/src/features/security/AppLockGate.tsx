import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import { Lock } from 'lucide-react-native';
import { Button, useTheme } from '../../ui';
import { useSettingsStore } from '../settings/store';
import { UNLOCK_METHODS, unlock } from './appLock';

/** Coming back within this time doesn't ask again (switching apps to copy an OTP…). */
const RELOCK_AFTER_MS = 60_000;

/**
 * Covers the app:
 *  - with the lock screen when app lock is on (at launch, and after the app was
 *    in the background for over a minute);
 *  - with a plain cover in the iOS app switcher, so balances don't show in the
 *    snapshot. (Android does this natively: setRecentsScreenshotEnabled(false).)
 */
export function AppLockGate({ children }: { children: React.ReactNode }) {
  const { palette } = useTheme();
  const appLock = useSettingsStore(state => state.appLock);
  const setAppLock = useSettingsStore(state => state.setAppLock);
  const [locked, setLocked] = useState(appLock);
  const [covered, setCovered] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const prompting = useRef(false);

  const tryUnlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      const result = await unlock();
      if (result === 'unavailable') setAppLock(false); // see UnlockResult
      if (result !== 'cancelled') setLocked(false);
    } finally {
      prompting.current = false;
    }
  }, [setAppLock]);

  useEffect(() => {
    if (!appLock) setLocked(false);
  }, [appLock]);

  useEffect(() => {
    if (locked) tryUnlock();
  }, [locked, tryUnlock]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      // The system prompt itself makes iOS "inactive"; don't cover/lock for it.
      if (prompting.current) return;
      if (Platform.OS === 'ios') setCovered(state !== 'active');
      if (state === 'background') backgroundedAt.current = Date.now();
      if (state === 'active' && backgroundedAt.current !== null) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (appLock && away > RELOCK_AFTER_MS) setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [appLock]);

  return (
    <View className="flex-1">
      {children}
      {locked || covered ? (
        <View className="absolute inset-0 items-center justify-center bg-background px-10">
          <View className="h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <Lock size={28} color={palette.primary} />
          </View>
          {locked ? (
            <>
              <Text className="mt-5 text-xl font-semibold text-foreground">
                SpendWise is locked
              </Text>
              <Text className="mt-1.5 text-center text-[15px] text-muted">
                Use {UNLOCK_METHODS} to continue.
              </Text>
              <Button label="Unlock" className="mt-8 self-stretch" onPress={tryUnlock} />
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
