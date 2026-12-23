import React from 'react';
import { Text, View } from 'react-native';

interface EmptyStateProps {
  emoji: string;
  title: string;
  body: string;
  children?: React.ReactNode;
}

export function EmptyState({ emoji, title, body, children }: EmptyStateProps) {
  return (
    <View className="items-center rounded-card border border-dashed border-border px-6 py-12">
      <Text className="text-5xl">{emoji}</Text>
      <Text className="mt-4 text-center text-lg font-semibold text-foreground">{title}</Text>
      <Text className="mt-2 text-center text-base leading-6 text-muted">{body}</Text>
      {children ? <View className="mt-6 w-full">{children}</View> : null}
    </View>
  );
}
