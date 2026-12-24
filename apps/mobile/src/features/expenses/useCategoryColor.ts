import { useCallback } from 'react';
import { useTheme } from '../../ui';
import { categoryVisual } from './categoryVisuals';
import { useCategories } from './hooks';

/** categoryId → display colour for the current theme (charts, bars, dots). */
export function useCategoryColor() {
  const { scheme } = useTheme();
  const { byId } = useCategories();
  return useCallback(
    (categoryId: string) => categoryVisual(categoryId, scheme, byId.get(categoryId)?.color).color,
    [scheme, byId],
  );
}
