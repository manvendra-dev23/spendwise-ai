import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { CategoryRow } from '../../../db/schema';
import { CategoryIcon } from './CategoryIcon';

interface CategoryGridProps {
  categories: readonly CategoryRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function CategoryGrid({ categories, selectedId, onSelect }: CategoryGridProps) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {categories.map(category => {
        const selected = category.id === selectedId;
        return (
          <Pressable
            key={category.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={category.name}
            onPress={() => onSelect(category.id)}
            className={`w-[23%] items-center rounded-xl border px-1 py-2.5 active:opacity-70 ${
              selected ? 'border-primary bg-primary/10' : 'border-border bg-surface'
            }`}
          >
            <CategoryIcon category={category} size={34} />
            <Text
              numberOfLines={1}
              className={`mt-1.5 text-xs ${selected ? 'font-semibold text-primary' : 'text-muted'}`}
            >
              {category.name.split(' ')[0]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
