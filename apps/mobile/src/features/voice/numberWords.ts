/**
 * Rewrites spoken numbers as digits: "two hundred and fifty" -> "250",
 * "fifteen hundred" -> "1500", "1 lakh 20 thousand" -> "120000",
 * "do sau" -> "200", "dedh sau" -> "150", "dhai hazaar" -> "2500".
 *
 * Hindi number words are only converted right before a scale word ("do sau"),
 * because on their own many are also everyday words ("do", "saat", "nau").
 */

const UNITS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

/** Hindi (romanised) small numbers: only valid right before a scale word. */
const HINDI_UNITS: Record<string, number> = {
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  chhah: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  bees: 20,
  pachas: 50,
  pachaas: 50,
};

/** "dedh sau" = 1.5 × 100, "dhai hazaar" = 2.5 × 1000, "sava sau" = 1.25 × 100. */
const HINDI_FRACTIONS: Record<string, number> = { dedh: 1.5, dhai: 2.5, dhaai: 2.5, sava: 1.25 };

/** Multiply the current group ("five hundred"). */
const HUNDREDS: Record<string, number> = { hundred: 100, sau: 100 };
/** Close the current group ("…thousand", "…lakh"). */
const SCALES: Record<string, number> = {
  thousand: 1_000,
  hazaar: 1_000,
  hazar: 1_000,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  crore: 10_000_000,
  crores: 10_000_000,
};

const DIGITS = /^\d[\d,]*(?:\.\d+)?$/;

const isScale = (word: string | undefined) =>
  word !== undefined && (word in HUNDREDS || word in SCALES);

/** Can `words[i]` be part of a spoken number? */
function isNumberWord(words: string[], i: number): boolean {
  const word = words[i]!;
  const next = words[i + 1];
  if (word in UNITS || isScale(word)) return true;
  if (word in HINDI_UNITS || word in HINDI_FRACTIONS || word === 'a') return isScale(next);
  if (DIGITS.test(word))
    return isScale(next) || (i > 0 && isNumberWord(words, i - 1) && isScale(words[i - 1]));
  // "two hundred AND fifty"
  if (word === 'and') return i > 0 && isScale(words[i - 1]) && next !== undefined && next in UNITS;
  return false;
}

function valueOf(run: string[]): number {
  let total = 0;
  let current = 0;
  for (const word of run) {
    if (word === 'and') continue;
    if (word === 'a') current += 1;
    else if (word in UNITS) current += UNITS[word]!;
    else if (word in HINDI_UNITS) current += HINDI_UNITS[word]!;
    else if (word in HINDI_FRACTIONS) current += HINDI_FRACTIONS[word]!;
    else if (DIGITS.test(word)) current += Number(word.replace(/,/g, ''));
    else if (word in HUNDREDS) current = (current || 1) * HUNDREDS[word]!;
    else if (word in SCALES) {
      total += (current || 1) * SCALES[word]!;
      current = 0;
    }
  }
  return Math.round((total + current) * 100) / 100;
}

export function wordsToNumbers(text: string): string {
  // Detach trailing punctuation so "fifty," still matches.
  const words = text
    .replace(/([a-z0-9])([,.!?])(\s|$)/g, '$1 $2$3')
    .split(/\s+/)
    .filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < words.length; ) {
    if (!isNumberWord(words, i)) {
      out.push(words[i]!);
      i++;
      continue;
    }
    let j = i;
    while (j < words.length && isNumberWord(words, j)) j++;
    const run = words.slice(i, j);
    // A lone "hundred"/"thousand" without any number before it isn't an amount.
    const hasValue = run.some(w => !(w in HUNDREDS || w in SCALES || w === 'and'));
    out.push(hasValue ? String(valueOf(run)) : run.join(' '));
    i = j;
  }
  return out.join(' ').replace(/ ([,.!?])(?=\s|$)/g, '$1');
}
