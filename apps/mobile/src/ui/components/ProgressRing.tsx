import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { Canvas, Path, Skia } from 'react-native-skia';

interface ProgressRingProps {
  /** 0–1 (values above 1 draw a full ring). */
  progress: number;
  color: string;
  trackColor: string;
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
}

/**
 * A circular progress ring drawn with Skia. The arc's `end` is a Reanimated
 * shared value, so it animates on the UI thread when `progress` changes.
 */
export function ProgressRing({
  progress,
  color,
  trackColor,
  size = 96,
  strokeWidth = 10,
  children,
}: ProgressRingProps) {
  const circle = useMemo(
    () => Skia.Path.Circle(size / 2, size / 2, (size - strokeWidth) / 2),
    [size, strokeWidth],
  );

  const end = useSharedValue(0);
  useEffect(() => {
    end.value = withTiming(Math.min(Math.max(progress, 0), 1), { duration: 700 });
  }, [progress, end]);

  return (
    <View style={{ width: size, height: size }}>
      {/* Skia circles start at 3 o'clock; rotate so progress starts at 12. */}
      <Canvas style={[{ width: size, height: size }, styles.rotate]}>
        <Path path={circle} style="stroke" strokeWidth={strokeWidth} color={trackColor} />
        <Path
          path={circle}
          style="stroke"
          strokeWidth={strokeWidth}
          strokeCap="round"
          color={color}
          start={0}
          end={end}
        />
      </Canvas>
      <View
        style={StyleSheet.absoluteFill}
        className="items-center justify-center"
        pointerEvents="none"
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ rotate: { transform: [{ rotate: '-90deg' }] } });
