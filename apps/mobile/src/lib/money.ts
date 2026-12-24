/**
 * Money helpers. Amounts are ALWAYS stored and summed as integers in minor units
 * (paise for INR): floats can't represent 0.1 exactly, so float totals drift.
 * Convert to major units only for display.
 */

const MINOR_DIGITS: Record<string, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  AED: 2,
  JPY: 0,
};

export function minorDigits(currency: string): number {
  return MINOR_DIGITS[currency.toUpperCase()] ?? 2;
}

/**
 * Major → minor units, e.g. 450.5 → 45050.
 * Uses exponent shifting ("1.005e2") instead of `x * 100`, because
 * 1.005 * 100 === 100.49999999999999 in floating point.
 */
export function toMinor(amountMajor: number, currency = 'INR'): number {
  if (!Number.isFinite(amountMajor)) {
    throw new RangeError(`Invalid amount: ${amountMajor}`);
  }
  const digits = minorDigits(currency);
  const sign = amountMajor < 0 ? -1 : 1;
  const shifted = Number(`${Math.abs(amountMajor)}e${digits}`);
  return sign * Math.round(shifted);
}

/**
 * Parses what a user typed ("₹1,234.50", "450") straight into minor units using
 * string maths — no floats involved. Returns null if it isn't a valid amount.
 */
export function parseAmountInput(input: string, currency = 'INR'): number | null {
  const digits = minorDigits(currency);
  const cleaned = input.replace(/[₹$€£,\s]/g, '').replace(/^(rs\.?|inr)/i, '');
  const pattern = digits > 0 ? new RegExp(`^(\\d+)(?:\\.(\\d{0,${digits}}))?$`) : /^(\d+)$/;
  const match = pattern.exec(cleaned);
  if (!match?.[1]) {
    return null;
  }
  const whole = match[1];
  const fraction = (match[2] ?? '').padEnd(digits, '0');
  const minor = Number(whole + fraction);
  return Number.isSafeInteger(minor) ? minor : null;
}

const formatterCache = new Map<string, Intl.NumberFormat>();

/** Creating Intl formatters is slow, so reuse them (matters inside long lists). */
function getFormatter(locale: string, currency: string, fractionDigits: number) {
  const key = `${locale}|${currency}|${fractionDigits}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    formatterCache.set(key, formatter);
  }
  return formatter;
}

export interface FormatMoneyOptions {
  currency?: string;
  locale?: string;
  /** 'auto' hides ".00" on whole amounts (₹450), 'always' keeps them (₹450.00). */
  decimals?: 'auto' | 'always';
}

/** 12345650 → "₹1,23,456.50" (en-IN uses lakh grouping). */
export function formatMoney(amountMinor: number, options: FormatMoneyOptions = {}): string {
  const { currency = 'INR', locale = 'en-IN', decimals = 'auto' } = options;
  const digits = minorDigits(currency);
  const divisor = 10 ** digits;
  const isWhole = amountMinor % divisor === 0;
  const fractionDigits = decimals === 'auto' && isWhole ? 0 : digits;
  return getFormatter(locale, currency, fractionDigits).format(amountMinor / divisor);
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
};

export function currencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? `${currency.toUpperCase()} `;
}

/**
 * Short labels for chart axes: ₹450, ₹1.2k, ₹15k, ₹1.5L, ₹2Cr (lakh/crore for
 * INR, k/M elsewhere). Written by hand: Hermes' Intl `notation: 'compact'`
 * support varies by platform.
 */
export function formatCompactMoney(amountMinor: number, currency = 'INR'): string {
  const major = Math.round(amountMinor / 10 ** minorDigits(currency));
  const symbol = currencySymbol(currency);
  const sign = major < 0 ? '-' : '';
  const value = Math.abs(major);
  const scales: [number, string][] =
    currency.toUpperCase() === 'INR'
      ? [
          [1e7, 'Cr'],
          [1e5, 'L'],
          [1e3, 'k'],
        ]
      : [
          [1e6, 'M'],
          [1e3, 'k'],
        ];
  for (const [size, suffix] of scales) {
    if (value >= size) {
      const scaled = value / size;
      const text = scaled < 10 ? String(Math.round(scaled * 10) / 10) : String(Math.round(scaled));
      return `${sign}${symbol}${text}${suffix}`;
    }
  }
  return `${sign}${symbol}${value}`;
}
