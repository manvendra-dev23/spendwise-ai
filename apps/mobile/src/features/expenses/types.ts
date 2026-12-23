import type { ExpenseRow } from '../../db/schema';

export type Expense = ExpenseRow;
export type TransactionType = ExpenseRow['type'];
export type PaymentMethod = NonNullable<ExpenseRow['paymentMethod']>;
export type ExpenseSource = ExpenseRow['source'];
export type ParseStatus = ExpenseRow['parseStatus'];

/** What the UI (or, later, the voice pipeline) provides to create an expense. */
export interface ExpenseInput {
  amountMinor: number;
  categoryId: string;
  occurredAt: Date;
  currency?: string;
  merchant?: string | null;
  note?: string | null;
  paymentMethod?: PaymentMethod | null;
  source?: ExpenseSource;
  rawTranscript?: string | null;
  parseStatus?: ParseStatus;
}

export interface CategoryTotal {
  categoryId: string;
  totalMinor: number;
  count: number;
}

export interface MonthSummary {
  monthKey: string;
  spentMinor: number;
  incomeMinor: number;
  expenseCount: number;
  incomeCount: number;
  /** Expense categories only, biggest first. */
  byCategory: CategoryTotal[];
}

export const MERCHANT_MAX_LENGTH = 60;
export const NOTE_MAX_LENGTH = 140;
