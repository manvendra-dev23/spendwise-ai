import type { CategoryRow } from '../../db/schema';
import type { Expense } from '../expenses/types';
import { minorDigits } from '../../lib/money';

const HEADERS = [
  'Date',
  'Time',
  'Type',
  'Amount',
  'Currency',
  'Category',
  'Merchant',
  'Note',
  'Payment method',
  'Added',
  'What you said',
];

/** RFC 4180: quote fields containing a comma, quote or newline; double inner quotes. */
export function csvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Plain decimal amount ("450.00"): spreadsheets should see a number, not "₹450". */
export function formatPlainAmount(amountMinor: number, currency: string): string {
  const digits = minorDigits(currency);
  return (amountMinor / 10 ** digits).toFixed(digits);
}

/**
 * All expenses as CSV, oldest first. Dates are the user's local day and time
 * (what they saw in the app), not UTC.
 */
export function expensesToCsv(
  expenses: readonly Expense[],
  categoriesById: ReadonlyMap<string, Pick<CategoryRow, 'name'>>,
): string {
  const rows = expenses.map(expense => {
    const occurred = new Date(expense.occurredAt);
    const time = `${String(occurred.getHours()).padStart(2, '0')}:${String(
      occurred.getMinutes(),
    ).padStart(2, '0')}`;
    return [
      expense.localDate,
      time,
      expense.type,
      formatPlainAmount(expense.amountMinor, expense.currency),
      expense.currency,
      categoriesById.get(expense.categoryId)?.name ?? expense.categoryId,
      expense.merchant,
      expense.note,
      expense.paymentMethod,
      expense.source,
      expense.rawTranscript,
    ]
      .map(csvField)
      .join(',');
  });
  return [HEADERS.join(','), ...rows].join('\r\n') + '\r\n';
}

/* eslint-disable no-bitwise -- byte packing is the whole point here */
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * UTF-8 → base64 without relying on btoa/TextEncoder (btoa only takes Latin-1,
 * and "₹" or Hindi merchant names aren't).
 */
export function utf8ToBase64(text: string): string {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000)
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 63),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63),
      );
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i]!, bytes[i + 1], bytes[i + 2]];
    out += BASE64[a >> 2];
    out += BASE64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? '=' : BASE64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? '=' : BASE64[c & 63];
  }
  return out;
}
/* eslint-enable no-bitwise */
