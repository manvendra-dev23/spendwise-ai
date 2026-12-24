import { asc, eq, isNull } from 'drizzle-orm';
import type { AppDatabase } from '../../db/createDatabase';
import { budgets, type BudgetRow } from '../../db/schema';
import { inTransaction } from '../../db/transaction';
import { uuidv7 } from '../../lib/id';
import { assertValidAmount } from '../expenses/validation';

export interface BudgetInput {
  /** null = the overall monthly budget. */
  categoryId: string | null;
  limitMinor: number;
  currency: string;
}

export function createBudgetRepository(
  db: AppDatabase,
  deps: { now?: () => Date; newId?: () => string } = {},
) {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => uuidv7());
  const forCategory = (categoryId: string | null) =>
    categoryId === null ? isNull(budgets.categoryId) : eq(budgets.categoryId, categoryId);

  return {
    /** Overall budget first, then category budgets. */
    async list(): Promise<BudgetRow[]> {
      const rows = await db.select().from(budgets).orderBy(asc(budgets.createdAt));
      return [
        ...rows.filter(row => row.categoryId === null),
        ...rows.filter(row => row.categoryId !== null),
      ];
    },

    /** Creates or replaces the budget for a category (or the overall one). */
    async set(input: BudgetInput): Promise<BudgetRow> {
      assertValidAmount(input.limitMinor);
      const timestamp = now().toISOString();
      return inTransaction(db, async tx => {
        const [existing] = await tx
          .select()
          .from(budgets)
          .where(forCategory(input.categoryId))
          .limit(1);
        if (existing) {
          const updated = {
            ...existing,
            limitMinor: input.limitMinor,
            currency: input.currency,
            updatedAt: timestamp,
          };
          await tx
            .update(budgets)
            .set({
              limitMinor: updated.limitMinor,
              currency: updated.currency,
              updatedAt: timestamp,
            })
            .where(eq(budgets.id, existing.id));
          return updated;
        }
        const row: BudgetRow = {
          id: newId(),
          categoryId: input.categoryId,
          period: 'month',
          limitMinor: input.limitMinor,
          currency: input.currency,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        await tx.insert(budgets).values(row);
        return row;
      });
    },

    /** Budgets are settings, not records: removing one really deletes it. */
    async remove(categoryId: string | null): Promise<void> {
      await db.delete(budgets).where(forCategory(categoryId));
    },
  };
}

export type BudgetRepository = ReturnType<typeof createBudgetRepository>;
