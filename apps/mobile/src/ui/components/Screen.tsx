import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { fontScaleCap } from '../typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ScreenProps {
  title?: string;
  subtitle?: string;
  /** Tab screens draw their own title under the status bar; modal screens have a native header. */
  withTopInset?: boolean;
  /** A small action shown at the right of the title (e.g. a header button). */
  headerRight?: React.ReactNode;
  children?: React.ReactNode;
}

export function Screen({
  title,
  subtitle,
  withTopInset = true,
  headerRight,
  children,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const paddingTop = withTopInset ? insets.top + 16 : 16;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[styles.content, { paddingTop }]}
      contentInsetAdjustmentBehavior="never"
    >
      {title ? (
        <View className="flex-row items-center justify-between">
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={fontScaleCap.title}
            className="shrink text-[28px] font-bold tracking-tight text-foreground"
          >
            {title}
          </Text>
          {headerRight}
        </View>
      ) : null}
      {subtitle ? <Text className="mt-0.5 text-[15px] text-muted">{subtitle}</Text> : null}
      <View className={`${title || subtitle ? 'mt-5' : ''} gap-3`}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 32 },
});
