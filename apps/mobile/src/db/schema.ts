import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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
    index('expenses_local_date_idx').on(table.localDate),
    index('expenses_category_date_idx').on(table.categoryId, table.localDate),
    index('expenses_deleted_at_idx').on(table.deletedAt),
    check('expenses_amount_positive', sql`${table.amountMinor} > 0`),
  ],
);

export type CategoryRow = typeof categories.$inferSelect;
export type ExpenseRow = typeof expenses.$inferSelect;
export type NewExpenseRow = typeof expenses.$inferInsert;
