import React from 'react';
import { Pressable, Text, View } from 'react-native';

interface SectionLabelProps {
  children: React.ReactNode;
  /** Optional link on the right, e.g. "See all". */
  action?: { label: string; onPress: () => void };
}

/** Sentence-case section heading (no shouting uppercase labels). */
export function SectionLabel({ children, action }: SectionLabelProps) {
  return (
    <View className="mb-3 flex-row items-center justify-between gap-3">
      <Text accessibilityRole="header" className="shrink text-[15px] font-semibold text-foreground">
        {children}
      </Text>
      {action ? (
        <Pressable accessibilityRole="button" hitSlop={12} onPress={action.onPress}>
          <Text className="text-sm font-medium text-primary">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
