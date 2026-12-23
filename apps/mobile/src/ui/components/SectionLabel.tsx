import React from 'react';
import { Text } from 'react-native';

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
      {children}
    </Text>
  );
}
