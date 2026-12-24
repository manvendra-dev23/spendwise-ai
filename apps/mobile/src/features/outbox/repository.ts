import { and, asc, count, eq, isNull, lte, min } from 'drizzle-orm';
import type { AppDatabase } from '../../db/createDatabase';
import { expenses, outbox, type OutboxRow } from '../../db/schema';
import { inTransaction } from '../../db/transaction';

/** What the AI may change on an expense parsed on-device. Never the amount. */
export interface LabelUpdate {
  id: string;
  categoryId: string;
  type: 'expense' | 'income';
  merchant: string | null;
  note: string | null;
  paymentMethod: 'upi' | 'cash' | 'card' | 'other' | null;
  occurredAt: string;
  localDate: string;
}

/** Outbox table access (jobs that need the network). */
export function createOutboxRepository(db: AppDatabase, deps: { now?: () => Date } = {}) {
  const now = deps.now ?? (() => new Date());

  return {
    /** Jobs whose retry time has come; with `ignoreSchedule`, every waiting job. */
    async listDue(limit = 10, { ignoreSchedule = false } = {}): Promise<OutboxRow[]> {
      return db
        .select()
        .from(outbox)
        .where(ignoreSchedule ? undefined : lte(outbox.nextAttemptAt, now().toISOString()))
        .orderBy(asc(outbox.createdAt))
        .limit(limit);
    },

    /** When the earliest job becomes due (to schedule a wake-up), or null. */
    async nextDueAt(): Promise<Date | null> {
      const [row] = await db.select({ at: min(outbox.nextAttemptAt) }).from(outbox);
      return row?.at ? new Date(row.at) : null;
    },

    async pendingCount(): Promise<number> {
      const [row] = await db.select({ n: count() }).from(outbox);
      return row?.n ?? 0;
    },

    async reschedule(id: string, attempts: number, nextAttemptAt: Date, lastError: string) {
      await db
        .update(outbox)
        .set({ attempts, nextAttemptAt: nextAttemptAt.toISOString(), lastError })
        .where(eq(outbox.id, id));
    },

    async remove(id: string) {
      await db.delete(outbox).where(eq(outbox.id, id));
    },

    /**
     * Applies a reparse result and deletes the job in ONE transaction, so a crash
     * can't leave the result applied with the job still queued (or the reverse).
     * Every write is guarded by `parse_status = 'local'`: if the user edited an
     * expense in the meantime, their version wins.
     */
    async completeReparse(jobId: string, updates: LabelUpdate[], reviewIds: string[]) {
      const timestamp = now().toISOString();
      const stillLocal = (id: string) =>
        and(eq(expenses.id, id), eq(expenses.parseStatus, 'local'), isNull(expenses.deletedAt));

      await inTransaction(db, async tx => {
        for (const { id, ...labels } of updates) {
          await tx
            .update(expenses)
            .set({ ...labels, parseStatus: 'llm', updatedAt: timestamp })
            .where(stillLocal(id));
        }
        for (const id of reviewIds) {
          await tx
            .update(expenses)
            .set({ parseStatus: 'needs_review', updatedAt: timestamp })
            .where(stillLocal(id));
        }
        await tx.delete(outbox).where(eq(outbox.id, jobId));
      });
    },
  };
}

export type OutboxRepository = ReturnType<typeof createOutboxRepository>;
