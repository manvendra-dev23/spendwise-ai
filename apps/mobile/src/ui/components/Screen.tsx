import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ScreenProps {
  title?: string;
  subtitle?: string;
  /** Tab screens draw their own title under the status bar; modal screens have a native header. */
  withTopInset?: boolean;
  children?: React.ReactNode;
}

export function Screen({ title, subtitle, withTopInset = true, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const paddingTop = withTopInset ? insets.top + 16 : 16;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[styles.content, { paddingTop }]}
      contentInsetAdjustmentBehavior="never"
    >
      {title ? <Text className="text-3xl font-bold text-foreground">{title}</Text> : null}
      {subtitle ? <Text className="mt-1 text-base text-muted">{subtitle}</Text> : null}
      <View className="mt-6 gap-4">{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 32 },
});
