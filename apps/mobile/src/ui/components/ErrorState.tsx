import React from 'react';
import { Text, View } from 'react-native';
import { CircleAlert } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  body?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  body = 'Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.',
  onRetry,
}: ErrorStateProps) {
  const { palette } = useTheme();
  return (
    <View className="items-center px-6 py-12" accessibilityRole="alert">
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-danger/10">
        <CircleAlert size={26} color={palette.danger} strokeWidth={1.75} />
      </View>
      <Text className="mt-4 text-center text-lg font-semibold text-foreground">{title}</Text>
      <Text className="mt-1.5 text-center text-[15px] leading-6 text-muted">{body}</Text>
      {onRetry ? (
        <Button label="Try again" className="mt-6 self-stretch" onPress={onRetry} />
      ) : null}
    </View>
  );
}
