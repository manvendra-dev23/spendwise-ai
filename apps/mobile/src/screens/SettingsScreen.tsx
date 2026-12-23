import React from 'react';
import { Text, View } from 'react-native';
import { DEFAULT_CATEGORIES } from '@spendwise/shared';
import { Card, Screen } from '../ui';

export function SettingsScreen() {
  return (
    <Screen title="Settings">
      <Card>
        <Text className="text-sm font-medium uppercase tracking-wider text-muted">Categories</Text>
        <View className="mt-3 gap-3">
          {DEFAULT_CATEGORIES.map(category => (
            <View key={category.id} className="flex-row items-center gap-3">
              <View className="h-3 w-3 rounded-full" style={{ backgroundColor: category.color }} />
              <Text className="text-base text-foreground">
                {category.emoji} {category.name}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
