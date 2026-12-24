import React from 'react';
import { Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeProvider';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body: string;
  children?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, body, children }: EmptyStateProps) {
  const { palette } = useTheme();
  return (
    <View className="items-center px-6 py-12">
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted">
        <Icon size={26} color={palette.muted} strokeWidth={1.75} />
      </View>
      <Text className="mt-4 text-center text-lg font-semibold text-foreground">{title}</Text>
      <Text className="mt-1.5 text-center text-[15px] leading-6 text-muted">{body}</Text>
      {children ? <View className="mt-6 w-full">{children}</View> : null}
    </View>
  );
}
