import React from 'react';
import { Text, View } from 'react-native';
import { useCategories } from '../features/expenses/hooks';
import { Card, Screen, SectionLabel } from '../ui';

export function SettingsScreen() {
  const { categories } = useCategories();

  return (
    <Screen title="Settings">
      <Card>
        <SectionLabel>Categories</SectionLabel>
        <View className="gap-3">
          {categories.map(category => (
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
