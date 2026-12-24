import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSnackbar } from '../snackbar';

const VISIBLE_MS = 4000;
/** With a screen reader on, people need time to move to "Undo" (WCAG 2.2.1). */
const SCREEN_READER_MIN_MS = 10_000;
const TAB_BAR_CLEARANCE = 72;

export function SnackbarHost() {
  const current = useSnackbar(state => state.current);
  const hide = useSnackbar(state => state.hide);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!current) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    (async () => {
      // Android: honours the user's "Time to take action" setting. iOS: returns VISIBLE_MS.
      const recommended = await AccessibilityInfo.getRecommendedTimeoutMillis(VISIBLE_MS);
      const screenReader = await AccessibilityInfo.isScreenReaderEnabled();
      if (cancelled) return;
      if (screenReader && Platform.OS === 'ios') {
        // `accessibilityRole="alert"` is spoken by TalkBack (live region) but not VoiceOver.
        AccessibilityInfo.announceForAccessibility(current.message);
      }
      const visibleMs = screenReader ? Math.max(recommended, SCREEN_READER_MIN_MS) : recommended;
      timer = setTimeout(() => hide(current.id), visibleMs);
    })();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [current, hide]);

  if (!current) {
    return null;
  }

  return (
    <Animated.View
      key={current.id}
      entering={FadeInDown.duration(200)}
      exiting={FadeOutDown.duration(150)}
      pointerEvents="box-none"
      style={[styles.container, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]}
    >
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className="flex-row items-center rounded-2xl bg-foreground px-4 py-3"
      >
        <Text className="flex-1 text-base text-background">{current.message}</Text>
        {current.actionLabel ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => {
              current.onAction?.();
              hide(current.id);
            }}
          >
            <Text className="ml-4 text-base font-bold text-primary">{current.actionLabel}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', left: 16, right: 16 },
});
