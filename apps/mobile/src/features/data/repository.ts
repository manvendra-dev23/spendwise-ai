import { asc, isNull, sql } from 'drizzle-orm';
import type { AppDatabase } from '../../db/createDatabase';
import { budgets, expenses, outbox } from '../../db/schema';
import { inTransaction } from '../../db/transaction';
import type { Expense } from '../expenses/types';

/** Whole-database operations for the "Your data" settings (export, erase). */
export function createDataRepository(db: AppDatabase) {
  return {
    /** Every expense the user can see (not deleted), oldest first. */
    async listAllExpenses(): Promise<Expense[]> {
      return db
        .select()
        .from(expenses)
        .where(isNull(expenses.deletedAt))
        .orderBy(asc(expenses.occurredAt));
    },

    /**
     * "Delete all data": a real erase, not a soft delete. Soft delete exists so a
     * single deletion can be undone; when the user asks for everything to go, rows
     * (including previously soft-deleted ones) are removed and the file is
     * compacted so the old pages don't linger on disk. Categories stay (they're
     * the built-in defaults).
     */
    async eraseEverything(): Promise<void> {
      await inTransaction(db, async tx => {
        await tx.delete(outbox);
        await tx.delete(budgets);
        await tx.delete(expenses);
      });
      await db.run(sql`VACUUM`);
    },
  };
}

export type DataRepository = ReturnType<typeof createDataRepository>;
