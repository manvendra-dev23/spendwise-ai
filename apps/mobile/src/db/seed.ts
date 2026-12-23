import { DEFAULT_CATEGORIES } from '@spendwise/shared';
import type { AppDatabase } from './createDatabase';
import { categories } from './schema';

/**
 * Inserts the built-in categories. Idempotent (`ON CONFLICT DO NOTHING`), so it runs
 * on every launch and new default categories added in an app update appear
 * automatically, while user edits to existing ones are kept.
 */
export async function seedDefaultCategories(db: AppDatabase): Promise<void> {
  await db
    .insert(categories)
    .values(
      DEFAULT_CATEGORIES.map((category, index) => ({
        id: category.id,
        name: category.name,
        emoji: category.emoji,
        color: category.color,
        isDefault: true,
        sortOrder: index,
      })),
    )
    .onConflictDoNothing();
}
