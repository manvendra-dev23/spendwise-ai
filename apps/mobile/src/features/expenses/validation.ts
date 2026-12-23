import { MERCHANT_MAX_LENGTH, NOTE_MAX_LENGTH } from './types';

export class ExpenseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExpenseValidationError';
  }
}

export function assertValidAmount(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new ExpenseValidationError('Amount must be a positive whole number of minor units');
  }
}

export function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new ExpenseValidationError('Invalid date');
  }
}

/** Trims; empty → null; rejects text longer than `max`. */
export function cleanText(value: string | null | undefined, max: number, field: string) {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > max) {
    throw new ExpenseValidationError(`${field} must be at most ${max} characters`);
  }
  return trimmed;
}

export const cleanMerchant = (value: string | null | undefined) =>
  cleanText(value, MERCHANT_MAX_LENGTH, 'Merchant');
export const cleanNote = (value: string | null | undefined) =>
  cleanText(value, NOTE_MAX_LENGTH, 'Note');
