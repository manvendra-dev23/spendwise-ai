import { z } from "zod";
import { CATEGORY_IDS } from "./categories";

export const TransactionType = z.enum(["expense", "income"]);
export const PaymentMethod = z.enum(["upi", "cash", "card", "other"]);

/** Body of POST /v1/parse-expense (app → worker). */
export const ParseRequest = z.object({
  transcript: z.string().trim().min(1).max(500),
  /** Device "now" so the LLM can resolve "yesterday", "last Friday"… */
  now: z.iso.datetime({ offset: true }),
  /** IANA timezone, e.g. "Asia/Kolkata". */
  tz: z.string().min(1).max(64),
  currency: z.string().length(3).default("INR"),
  locale: z.string().max(16).default("en-IN"),
});
export type ParseRequest = z.infer<typeof ParseRequest>;

/**
 * One transaction as extracted by the LLM. `amount` is in MAJOR units (₹450.50)
 * because that's what people say; the app converts it to integer minor units
 * before storing (see apps/mobile/src/lib/money.ts).
 */
export const ParsedExpense = z.object({
  type: TransactionType,
  amount: z.number().positive().max(10_000_000),
  currency: z.string().length(3).default("INR"),
  category: z.enum(CATEGORY_IDS),
  merchant: z.string().max(60).nullable(),
  note: z.string().max(140).nullable(),
  occurredAt: z.iso.datetime({ offset: true }),
  paymentMethod: PaymentMethod.nullable(),
  confidence: z.number().min(0).max(1),
});
export type ParsedExpense = z.infer<typeof ParsedExpense>;

/** Response of POST /v1/parse-expense (worker → app). */
export const ParseResponse = z.object({
  isExpense: z.boolean(),
  expenses: z.array(ParsedExpense).max(10),
});
export type ParseResponse = z.infer<typeof ParseResponse>;

/** Error envelope returned by every API endpoint. */
export const ApiErrorBody = z.object({
  code: z.string(),
  message: z.string(),
  retryable: z.boolean(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
