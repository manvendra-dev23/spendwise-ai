import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSnackbar } from '../snackbar';

const VISIBLE_MS = 4000;
const TAB_BAR_CLEARANCE = 72;

export function SnackbarHost() {
  const current = useSnackbar(state => state.current);
  const hide = useSnackbar(state => state.hide);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!current) {
      return;
    }
    const timer = setTimeout(() => hide(current.id), VISIBLE_MS);
    return () => clearTimeout(timer);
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
