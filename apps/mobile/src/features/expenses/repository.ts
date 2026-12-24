import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm';
import type { SQLiteUpdateSetSource } from 'drizzle-orm/sqlite-core';
import type { AppDatabase } from '../../db/createDatabase';
import { categories, expenses, outbox, type NewExpenseRow } from '../../db/schema';
import { inTransaction } from '../../db/transaction';
import type { ReparsePayload } from '../outbox/types';
import { deviceTimeZone, monthDateRange, toLocalDateKey } from '../../lib/dates';
import { uuidv7 } from '../../lib/id';
import type { Expense, ExpenseInput, MonthSummary, TransactionType } from './types';
import {
  assertValidAmount,
  assertValidDate,
  cleanMerchant,
  cleanNote,
  ExpenseValidationError,
} from './validation';

export interface RepositoryDeps {
  now?: () => Date;
  newId?: () => string;
  timeZone?: () => string;
}

/** The "income" category is the only one that represents money coming in. */
export const typeForCategory = (categoryId: string): TransactionType =>
  categoryId === 'income' ? 'income' : 'expense';

/**
 * All expense/category database access lives here (screens never write SQL).
 * Dependencies (clock, id, timezone) are injectable so tests are deterministic.
 */
export function createExpenseRepository(db: AppDatabase, deps: RepositoryDeps = {}) {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => uuidv7());
  const timeZone = deps.timeZone ?? deviceTimeZone;
  const notDeleted = isNull(expenses.deletedAt);

  function buildRow(input: ExpenseInput): NewExpenseRow {
    assertValidAmount(input.amountMinor);
    assertValidDate(input.occurredAt);
    const timestamp = now().toISOString();
    return {
      id: newId(),
      type: typeForCategory(input.categoryId),
      amountMinor: input.amountMinor,
      currency: input.currency ?? 'INR',
      categoryId: input.categoryId,
      merchant: cleanMerchant(input.merchant),
      note: cleanNote(input.note),
      paymentMethod: input.paymentMethod ?? null,
      occurredAt: input.occurredAt.toISOString(),
      localDate: toLocalDateKey(input.occurredAt),
      tz: timeZone(),
      source: input.source ?? 'manual',
      rawTranscript: input.rawTranscript ?? null,
      parseStatus: input.parseStatus ?? 'manual',
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };
  }

  async function getByIds(ids: string[]): Promise<Expense[]> {
    if (ids.length === 0) return [];
    const rows = await db
      .select()
      .from(expenses)
      .where(and(inArray(expenses.id, ids), notDeleted));
    // Keep the caller's order (spoken order for a voice batch).
    const byId = new Map(rows.map(row => [row.id, row]));
    return ids.flatMap(id => byId.get(id) ?? []);
  }

  async function getById(id: string): Promise<Expense | undefined> {
    const rows = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, id), notDeleted))
      .limit(1);
    return rows[0];
  }

  return {
    getById,

    async create(input: ExpenseInput): Promise<Expense> {
      const row = buildRow(input);
      await db.insert(expenses).values(row);
      const created = await getById(row.id);
      if (!created) {
        throw new Error('Expense was not saved');
      }
      return created;
    },

    /**
     * Saves one voice utterance's expenses atomically. With `reparse`, the outbox
     * job asking the AI to refine them is written in the SAME transaction: there is
     * never an on-device-parsed expense without its pending job, or vice versa.
     */
    async createMany(
      inputs: ExpenseInput[],
      options: { reparse?: Omit<ReparsePayload, 'expenseIds'> } = {},
    ): Promise<Expense[]> {
      const rows = inputs.map(buildRow);
      if (rows.length === 0) return [];
      await inTransaction(db, async tx => {
        await tx.insert(expenses).values(rows);
        if (options.reparse) {
          const payload: ReparsePayload = {
            ...options.reparse,
            expenseIds: rows.map(row => row.id),
          };
          const timestamp = now().toISOString();
          await tx.insert(outbox).values({
            id: newId(),
            kind: 'reparse',
            payload: JSON.stringify(payload),
            attempts: 0,
            nextAttemptAt: timestamp,
            lastError: null,
            createdAt: timestamp,
          });
        }
      });
      return getByIds(rows.map(row => row.id));
    },

    getByIds,

    /** "This is correct": clears the needs-review / AI-pending state. */
    async markReviewed(id: string): Promise<void> {
      await db
        .update(expenses)
        .set({ parseStatus: 'manual', updatedAt: now().toISOString() })
        .where(and(eq(expenses.id, id), notDeleted));
    },

    async update(id: string, patch: Partial<ExpenseInput>): Promise<Expense> {
      const changes: SQLiteUpdateSetSource<typeof expenses> = {
        updatedAt: now().toISOString(),
        // A human edited it: it's no longer "parsed on device, AI pending" or
        // "needs review", and the outbox runner must leave it alone.
        parseStatus: sql`CASE WHEN ${expenses.parseStatus} IN ('local', 'needs_review') THEN 'manual' ELSE ${expenses.parseStatus} END`,
      };
      if (patch.amountMinor !== undefined) {
        assertValidAmount(patch.amountMinor);
        changes.amountMinor = patch.amountMinor;
      }
      if (patch.categoryId !== undefined) {
        changes.categoryId = patch.categoryId;
        changes.type = typeForCategory(patch.categoryId);
      }
      if (patch.occurredAt !== undefined) {
        assertValidDate(patch.occurredAt);
        changes.occurredAt = patch.occurredAt.toISOString();
        changes.localDate = toLocalDateKey(patch.occurredAt);
        changes.tz = timeZone();
      }
      if (patch.merchant !== undefined) {
        changes.merchant = cleanMerchant(patch.merchant);
      }
      if (patch.note !== undefined) {
        changes.note = cleanNote(patch.note);
      }
      if (patch.paymentMethod !== undefined) {
        changes.paymentMethod = patch.paymentMethod;
      }
      if (patch.currency !== undefined) {
        changes.currency = patch.currency;
      }

      await db
        .update(expenses)
        .set(changes)
        .where(and(eq(expenses.id, id), notDeleted));
      const updated = await getById(id);
      if (!updated) {
        throw new ExpenseValidationError(`Expense ${id} not found`);
      }
      return updated;
    },

    /** Soft delete: the row stays so "Undo" can restore it. */
    async softDelete(id: string): Promise<void> {
      const timestamp = now().toISOString();
      await db
        .update(expenses)
        .set({ deletedAt: timestamp, updatedAt: timestamp })
        .where(eq(expenses.id, id));
    },

    async restore(id: string): Promise<void> {
      await db
        .update(expenses)
        .set({ deletedAt: null, updatedAt: now().toISOString() })
        .where(eq(expenses.id, id));
    },

    /** Newest first: by local day, then by exact time. */
    async listByMonth(monthKey: string): Promise<Expense[]> {
      const { start, end } = monthDateRange(monthKey);
      return db
        .select()
        .from(expenses)
        .where(and(notDeleted, gte(expenses.localDate, start), lt(expenses.localDate, end)))
        .orderBy(desc(expenses.localDate), desc(expenses.occurredAt), desc(expenses.id));
    },

    async listRecent(limit = 5): Promise<Expense[]> {
      return db
        .select()
        .from(expenses)
        .where(notDeleted)
        .orderBy(desc(expenses.localDate), desc(expenses.occurredAt), desc(expenses.id))
        .limit(limit);
    },

    /** Totals are computed in SQL (GROUP BY), not by loading every row into JS. */
    async monthSummary(monthKey: string): Promise<MonthSummary> {
      const { start, end } = monthDateRange(monthKey);
      const groups = await db
        .select({
          categoryId: expenses.categoryId,
          type: expenses.type,
          totalMinor: sql<number>`sum(${expenses.amountMinor})`.mapWith(Number),
          count: sql<number>`count(*)`.mapWith(Number),
        })
        .from(expenses)
        .where(and(notDeleted, gte(expenses.localDate, start), lt(expenses.localDate, end)))
        .groupBy(expenses.categoryId, expenses.type);

      const summary: MonthSummary = {
        monthKey,
        spentMinor: 0,
        incomeMinor: 0,
        expenseCount: 0,
        incomeCount: 0,
        byCategory: [],
      };
      for (const group of groups) {
        if (group.type === 'income') {
          summary.incomeMinor += group.totalMinor;
          summary.incomeCount += group.count;
        } else {
          summary.spentMinor += group.totalMinor;
          summary.expenseCount += group.count;
          summary.byCategory.push({
            categoryId: group.categoryId,
            totalMinor: group.totalMinor,
            count: group.count,
          });
        }
      }
      summary.byCategory.sort((a, b) => b.totalMinor - a.totalMinor);
      return summary;
    },

    async listCategories() {
      return db
        .select()
        .from(categories)
        .where(eq(categories.archived, false))
        .orderBy(asc(categories.sortOrder));
    },
  };
}

export type ExpenseRepository = ReturnType<typeof createExpenseRepository>;
