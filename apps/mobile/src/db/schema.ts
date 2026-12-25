import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Database schema (SQLite via op-sqlite on device, sql.js in tests).
 * Change it → run `pnpm db:generate` → commit the new SQL migration. Never edit a
 * migration that has shipped; add a new one.
 */

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  emoji: text('emoji').notNull(),
  color: text('color').notNull(),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
});

export const expenses = sqliteTable(
  'expenses',
  {
    /** UUID v7: generated on the device (works offline) and sorts by creation time. */
    id: text('id').primaryKey(),
    type: text('type', { enum: ['expense', 'income'] }).notNull(),
    /** Integer minor units (paise). Never a float. */
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    merchant: text('merchant'),
    note: text('note'),
    paymentMethod: text('payment_method', { enum: ['upi', 'cash', 'card', 'other'] }),
    /** Exact instant, ISO-8601 UTC. */
    occurredAt: text('occurred_at').notNull(),
    /**
     * The user's calendar day ("2026-12-24") when it happened. SQLite has no
     * timezone support, so we store the local day explicitly: month/day queries
     * become simple indexed string comparisons.
     */
    localDate: text('local_date').notNull(),
    /** IANA timezone at the time of entry, e.g. "Asia/Kolkata". */
    tz: text('tz').notNull(),
    source: text('source', { enum: ['voice', 'manual'] }).notNull(),
    rawTranscript: text('raw_transcript'),
    parseStatus: text('parse_status', {
      enum: ['llm', 'local', 'manual', 'needs_review'],
    }).notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    /** Soft delete: enables "Undo" and (later) syncing deletions. */
    deletedAt: text('deleted_at'),
  },
  table => [
    // Every screen reads active rows by local day, newest first. A partial index
    // over exactly those rows, in that order: month ranges are an index range,
    // "recent" reads the first few entries without sorting, and deleted rows
    // aren't in it at all. The queries' own `deleted_at IS NULL` matches the
    // index condition, so SQLite picks it even without ANALYZE statistics.
    // (A plain index on deleted_at was dropped: IS NULL matches ~every row, and
    // without statistics SQLite chose it for every query, reading the whole table.)
    index('expenses_active_date_idx')
      .on(table.localDate, table.occurredAt, table.id)
      .where(sql`${table.deletedAt} IS NULL`),
    index('expenses_category_date_idx').on(table.categoryId, table.localDate),
    check('expenses_amount_positive', sql`${table.amountMinor} > 0`),
  ],
);

/**
 * Outbox: work that needs the network, saved in the same transaction as the data
 * it belongs to, so it survives offline periods, app kills and reboots. A runner
 * (features/outbox) drains it with backoff.
 */
export const outbox = sqliteTable(
  'outbox',
  {
    /** UUID v7. Also the job's idempotency key. */
    id: text('id').primaryKey(),
    /** 'reparse': expenses parsed on-device; ask the AI to refine them later. */
    kind: text('kind', { enum: ['reparse'] }).notNull(),
    /** JSON, shape depends on `kind` (validated with Zod when read). */
    payload: text('payload').notNull(),
    attempts: integer('attempts').notNull().default(0),
    /** ISO UTC; the job is due when this is <= now. */
    nextAttemptAt: text('next_attempt_at').notNull(),
    lastError: text('last_error'),
    createdAt: text('created_at').notNull(),
  },
  table => [index('outbox_next_attempt_idx').on(table.nextAttemptAt)],
);

/**
 * Monthly spending limits. `category_id` NULL = the overall budget.
 * One budget per category: a unique index (NULLs count as distinct in SQLite,
 * so it doesn't cover the overall one), plus a partial unique index that allows
 * only one row WHERE category_id IS NULL.
 */
export const budgets = sqliteTable(
  'budgets',
  {
    id: text('id').primaryKey(),
    categoryId: text('category_id').references(() => categories.id),
    /** Only monthly budgets for now; the column keeps weekly/yearly possible. */
    period: text('period', { enum: ['month'] })
      .notNull()
      .default('month'),
    /** Integer minor units, like every amount. */
    limitMinor: integer('limit_minor').notNull(),
    currency: text('currency').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  table => [
    uniqueIndex('budgets_category_unique').on(table.categoryId),
    uniqueIndex('budgets_overall_unique')
      .on(table.period)
      .where(sql`${table.categoryId} IS NULL`),
    check('budgets_limit_positive', sql`${table.limitMinor} > 0`),
  ],
);

export type CategoryRow = typeof categories.$inferSelect;
export type ExpenseRow = typeof expenses.$inferSelect;
export type NewExpenseRow = typeof expenses.$inferInsert;
export type OutboxRow = typeof outbox.$inferSelect;
export type BudgetRow = typeof budgets.$inferSelect;
