import React, { useEffect } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface SkeletonProps {
  /** Size and shape (e.g. "h-8 w-32 rounded-lg"); the colour comes from here. */
  className?: string;
  style?: ViewStyle;
}

/**
 * A placeholder block shaped like the content that's loading, so the layout
 * doesn't jump when data arrives. The pulse runs on the UI thread and follows
 * the system "reduce motion" setting (Reanimated's default).
 */
export function Skeleton({ className = 'h-4 w-full', style }: SkeletonProps) {
  const opacity = useSharedValue(0.5);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 750 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[animatedStyle, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View className={`rounded-md bg-surface-muted ${className}`} />
    </Animated.View>
  );
}

/** A list row placeholder: icon tile, two lines, amount. */
export function SkeletonRow() {
  return (
    <View className="flex-row items-center gap-3 py-3">
      <Skeleton className="h-10 w-10 rounded-xl" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-3.5 w-2/5" />
        <Skeleton className="h-3 w-3/5" />
      </View>
      <Skeleton className="h-3.5 w-14" />
    </View>
  );
}
