import React, { useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Mic, Square } from '../../../ui/icons';
import { useTheme } from '../../../ui';

/** A press shorter than this is a tap: listening continues until the next tap. */
const HOLD_THRESHOLD_MS = 350;

interface Props {
  listening: boolean;
  disabled?: boolean;
  volume: SharedValue<number>;
  onStart: () => void;
  onStop: () => void;
}

/**
 * Hold to talk, release to finish. A quick tap switches to tap-to-start /
 * tap-to-stop, which also makes it usable with screen readers (they can't hold).
 */
export function HoldToTalkButton({ listening, disabled, volume, onStart, onStop }: Props) {
  const { palette } = useTheme();
  const pressStartedAt = useRef<number | null>(null);
  const tapMode = useRef(false);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + volume.value * 0.45 }],
    opacity: 0.18 + volume.value * 0.5,
  }));

  const onPressIn = () => {
    if (disabled) return;
    if (listening && tapMode.current) {
      tapMode.current = false;
      pressStartedAt.current = null;
      onStop();
      return;
    }
    if (listening) return;
    tapMode.current = false;
    pressStartedAt.current = Date.now();
    onStart();
  };

  const onPressOut = () => {
    if (pressStartedAt.current === null) return;
    const held = Date.now() - pressStartedAt.current;
    pressStartedAt.current = null;
    if (held >= HOLD_THRESHOLD_MS) {
      onStop();
    } else {
      tapMode.current = true;
    }
  };

  return (
    <View className="h-48 w-48 items-center justify-center">
      <Animated.View
        pointerEvents="none"
        className="absolute h-40 w-40 rounded-full bg-primary"
        style={ringStyle}
      />
      <Pressable
        testID="hold-to-talk"
        accessibilityRole="button"
        accessibilityLabel={listening ? 'Stop listening' : 'Hold to talk'}
        accessibilityHint={
          listening
            ? undefined
            : 'Hold, say an expense, then release. Or tap to start and tap again to stop.'
        }
        accessibilityState={{ disabled: !!disabled, busy: listening }}
        disabled={disabled}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        className={`h-28 w-28 items-center justify-center rounded-full ${
          disabled ? 'bg-surface-muted' : 'bg-primary active:opacity-90'
        }`}
      >
        {listening ? (
          <Square
            color={palette['primary-foreground']}
            fill={palette['primary-foreground']}
            size={34}
          />
        ) : (
          <Mic color={disabled ? palette.muted : palette['primary-foreground']} size={46} />
        )}
      </Pressable>
    </View>
  );
}
