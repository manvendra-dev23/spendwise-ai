import React from 'react';
import { View } from 'react-native';
import type { CategoryRow } from '../../../db/schema';
import { useTheme } from '../../../ui';
import { categoryVisual } from '../categoryVisuals';

/** A category's line icon on a soft tint of its colour. */
export function CategoryIcon({
  category,
  size = 40,
}: {
  category: Pick<CategoryRow, 'id' | 'color'> | undefined;
  size?: number;
}) {
  const { scheme } = useTheme();
  const { Icon, color } = categoryVisual(category?.id, scheme, category?.color);
  return (
    <View
      className="items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: `${color}${scheme === 'dark' ? '2E' : '1C'}`,
      }}
    >
      <Icon size={size * 0.5} color={color} strokeWidth={2} />
    </View>
  );
}
