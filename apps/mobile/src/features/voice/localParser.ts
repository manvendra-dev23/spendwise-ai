import type { ParseResponse, ParsedExpense } from '@spendwise/shared';
import { addDaysToKey } from '../../lib/dates';
import { wordsToNumbers } from './numberWords';

/**
 * Offline fallback when the AI endpoint can't be reached: a deliberately simple
 * rule-based parser (amount + keyword category). It's honest about being rough:
 * results get low confidence and are shown for review, never saved blindly.
 */

type Category = ParsedExpense['category'];

const KEYWORDS: [Category, string[]][] = [
  [
    'income',
    ['salary', 'refund', 'refunded', 'cashback', 'received', 'got paid', 'paid me', 'credited'],
  ],
  [
    'food',
    [
      'swiggy',
      'zomato',
      'lunch',
      'dinner',
      'breakfast',
      'chai',
      'tea',
      'coffee',
      'khana',
      'restaurant',
      'pizza',
      'samosa',
      'snack',
      'food',
      'starbucks',
    ],
  ],
  [
    'groceries',
    [
      'grocery',
      'groceries',
      'blinkit',
      'zepto',
      'bigbasket',
      'dmart',
      'kirana',
      'sabzi',
      'vegetables',
      'milk',
      'fruits',
    ],
  ],
  [
    'transport',
    [
      'uber',
      'ola',
      'rapido',
      'auto',
      'cab',
      'taxi',
      'petrol',
      'diesel',
      'fuel',
      'metro',
      'bus',
      'parking',
      'toll',
    ],
  ],
  ['shopping', ['amazon', 'flipkart', 'myntra', 'shoes', 'clothes', 'shirt', 'shopping']],
  [
    'bills',
    [
      'bill',
      'electricity',
      'recharge',
      'wifi',
      'internet',
      'broadband',
      'jio',
      'airtel',
      'netflix',
      'subscription',
    ],
  ],
  ['rent', ['rent', 'maintenance', 'pg']],
  ['entertainment', ['movie', 'pvr', 'inox', 'concert', 'game', 'tickets']],
  ['health', ['medicine', 'medicines', 'doctor', 'pharmacy', 'hospital', 'gym', 'apollo']],
  ['education', ['course', 'book', 'books', 'tuition', 'udemy', 'fees']],
  ['travel', ['flight', 'train', 'hotel', 'trip', 'irctc']],
  ['personal', ['haircut', 'salon', 'parlour']],
  ['gifts', ['gift', 'donation', 'donated']],
  ['investments', ['sip', 'mutual fund', 'stocks', 'shares', 'fd', 'fixed deposit']],
];

const MERCHANTS = [
  'Swiggy',
  'Zomato',
  'Blinkit',
  'Zepto',
  'BigBasket',
  'DMart',
  'Uber',
  'Ola',
  'Rapido',
  'Amazon',
  'Flipkart',
  'Myntra',
  'Netflix',
  'Jio',
  'Airtel',
  'PVR',
  'INOX',
  'Starbucks',
  'Apollo',
];

const PAYMENT: [NonNullable<ParsedExpense['paymentMethod']>, RegExp][] = [
  ['upi', /\b(upi|gpay|google pay|phonepe|phone pe|paytm|bhim)\b/],
  ['card', /\b(card|credit|debit)\b/],
  ['cash', /\b(cash|nakad)\b/],
];

const MULTIPLIERS: Record<string, number> = {
  k: 1_000,
  thousand: 1_000,
  hazaar: 1_000,
  hazar: 1_000,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  crore: 10_000_000,
};

const AMOUNT =
  /(₹\s*|\brs\.?\s*|\binr\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|hazaar|hazar|lakhs?|lac|crore)?\b(\s*(?:rupees?|rupaye|rupay|rs|inr|bucks)\b)?/g;

const hasWord = (text: string, word: string) => new RegExp(`\\b${word}\\b`).test(text);

function amountIn(segment: string): number | null {
  // With several numbers ("2 coffees for 300") prefer one marked as money
  // (₹, rs, rupees), otherwise the largest.
  let marked: number | null = null;
  let largest: number | null = null;
  for (const [, prefix, digits, multiplier, suffix] of segment.matchAll(AMOUNT)) {
    if (!digits) continue;
    const value =
      Number(digits.replace(/,/g, '')) * (multiplier ? MULTIPLIERS[multiplier] ?? 1 : 1);
    if (!Number.isFinite(value) || value <= 0) continue;
    const rounded = Math.round(value * 100) / 100;
    if ((prefix || suffix) && marked === null) marked = rounded;
    if (largest === null || rounded > largest) largest = rounded;
  }
  return marked ?? largest;
}

/**
 * Plans aren't transactions: "tomorrow I'll pay 500", "next week rent dena hai".
 * ("kal" alone is ambiguous, yesterday or tomorrow, so it isn't treated as future.)
 */
const FUTURE_PLAN =
  /\b(tomorrow|next (week|month|year)|will (pay|spend|buy|give)|going to (pay|spend|buy)|planning to|dena hai|dunga|dungi|karna hai)\b/;

function dateIn(text: string, today: string): string {
  if (/\b(day before yesterday|parso|parson)\b/.test(text)) return addDaysToKey(today, -2);
  if (/\b(yesterday|kal|last night)\b/.test(text)) return addDaysToKey(today, -1);
  return today;
}

export function parseLocally(
  transcript: string,
  { today, currency }: { today: string; currency: string },
): ParseResponse {
  const text = wordsToNumbers(transcript.toLowerCase());
  if (FUTURE_PLAN.test(text)) return { isExpense: false, expenses: [] };
  const date = dateIn(text, today);
  const paymentMethod = PAYMENT.find(([, pattern]) => pattern.test(text))?.[0] ?? null;

  // "200 on petrol and 50 on chai" -> one segment per amount. A comma followed by a
  // digit is a thousands separator ("18,000"), not a list separator.
  const segments = text.split(/\s*(?:,(?!\d)|\band\b|\baur\b|\bplus\b)\s*/).filter(Boolean);
  const expenses: ParsedExpense[] = [];
  for (const segment of segments) {
    const amount = amountIn(segment);
    if (amount === null) continue;
    // Keywords may sit in a neighbouring segment ("lunch, 450"): fall back to the whole text.
    const categoryFor = (source: string) =>
      KEYWORDS.find(([, words]) => words.some(word => hasWord(source, word)))?.[0];
    const category = categoryFor(segment) ?? categoryFor(text) ?? 'other';
    const merchant = MERCHANTS.find(name => hasWord(segment, name.toLowerCase())) ?? null;
    expenses.push({
      type: category === 'income' ? 'income' : 'expense',
      amount,
      currency,
      category,
      merchant,
      note: null,
      date,
      paymentMethod,
      confidence: 0.4,
    });
  }
  return { isExpense: expenses.length > 0, expenses: expenses.slice(0, 10) };
}
