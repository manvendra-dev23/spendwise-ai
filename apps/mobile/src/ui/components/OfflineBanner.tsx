import React from 'react';
import { Text, View } from 'react-native';
import { CloudOff } from 'lucide-react-native';
import { useIsOnline } from '../../lib/network';
import { useTheme } from '../theme/ThemeProvider';

/** Small "you're offline" pill; renders nothing when online. */
export function OfflineBanner({ message }: { message?: string }) {
  const online = useIsOnline();
  const { palette } = useTheme();
  if (online) return null;
  return (
    <View
      accessibilityRole="alert"
      className="flex-row items-center gap-2 self-start rounded-full bg-surface-muted px-3 py-1.5"
    >
      <CloudOff color={palette.muted} size={14} />
      <Text className="text-sm text-muted">
        {message ?? 'Offline · everything still saves on your phone'}
      </Text>
    </View>
  );
}
