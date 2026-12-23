/**
 * Pure logic for the on-screen amount keypad. The amount is kept as the raw string
 * the user typed ("1250.5") and converted to integer minor units only on save
 * (`parseAmountInput`), so no floating point is ever involved.
 */

export type KeypadKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '.'
  | 'backspace';

export const MAX_WHOLE_DIGITS = 9; // up to ₹99,99,99,999

export function applyKeypadKey(current: string, key: KeypadKey, decimals = 2): string {
  if (key === 'backspace') {
    return current.slice(0, -1);
  }
  if (key === '.') {
    if (decimals === 0 || current.includes('.')) {
      return current;
    }
    return current === '' ? '0.' : `${current}.`;
  }
  const dotIndex = current.indexOf('.');
  if (dotIndex >= 0) {
    const fractionLength = current.length - dotIndex - 1;
    return fractionLength >= decimals ? current : current + key;
  }
  if (current === '0') {
    return key; // no leading zeros: "0" then "5" → "5"
  }
  if (current.length >= MAX_WHOLE_DIGITS) {
    return current;
  }
  return current === '' && key === '0' ? '0' : current + key;
}

/** "1234567.5" → "12,34,567.5" (keeps a trailing "." while typing). */
export function formatAmountDisplay(raw: string, locale = 'en-IN'): string {
  if (raw === '') {
    return '0';
  }
  const [whole = '0', fraction] = raw.split('.');
  const grouped = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
    Number(whole || '0'),
  );
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/** Turns stored minor units back into keypad text for editing: 45050 → "450.5". */
export function minorToRawInput(amountMinor: number, decimals = 2): string {
  const divisor = 10 ** decimals;
  const whole = Math.floor(amountMinor / divisor);
  const fraction = String(amountMinor % divisor)
    .padStart(decimals, '0')
    .replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}
