import { formatCompactMoney, formatMoney, parseAmountInput, toMinor } from '../money';

describe('toMinor', () => {
  it.each([
    [450, 45000],
    [450.5, 45050],
    [19.99, 1999],
    [1.005, 101], // naive 1.005 * 100 gives 100.4999… → 100
    [0.1 + 0.2, 30], // 0.30000000000000004
    [0, 0],
  ])('%p rupees → %p paise', (major, minor) => {
    expect(toMinor(major)).toBe(minor);
  });

  it('respects currencies without minor units', () => {
    expect(toMinor(1500, 'JPY')).toBe(1500);
  });

  it('rejects NaN and Infinity', () => {
    expect(() => toMinor(Number.NaN)).toThrow(RangeError);
    expect(() => toMinor(Infinity)).toThrow(RangeError);
  });

  it('keeps totals exact where float maths drifts', () => {
    const prices = [0.1, 0.2, 0.3];
    const floatTotal = prices.reduce((a, b) => a + b, 0);
    const minorTotal = prices.map(p => toMinor(p)).reduce((a, b) => a + b, 0);
    expect(floatTotal).not.toBe(0.6);
    expect(minorTotal).toBe(60);
  });
});

describe('parseAmountInput', () => {
  it.each([
    ['450', 45000],
    ['450.5', 45050],
    ['450.50', 45050],
    ['1,234.75', 123475],
    ['₹ 1,00,000', 10000000],
    ['Rs. 99', 9900],
    ['12.', 1200],
  ])('%p → %p', (input, minor) => {
    expect(parseAmountInput(input)).toBe(minor);
  });

  it.each(['', 'abc', '12.345', '-5', '1.2.3', '.'])('rejects %p', input => {
    expect(parseAmountInput(input)).toBeNull();
  });
});

describe('formatMoney', () => {
  it('uses Indian digit grouping and hides .00 on whole amounts', () => {
    expect(formatMoney(45000)).toBe('₹450');
    expect(formatMoney(12345650)).toBe('₹1,23,456.50');
  });

  it('can always show decimals', () => {
    expect(formatMoney(45000, { decimals: 'always' })).toBe('₹450.00');
  });

  it('formats other currencies and locales', () => {
    expect(formatMoney(199, { currency: 'USD', locale: 'en-US' })).toBe('$1.99');
  });
});

describe('formatCompactMoney', () => {
  it.each([
    [0, 'INR', '₹0'],
    [45000, 'INR', '₹450'],
    [120000, 'INR', '₹1.2k'],
    [1500000, 'INR', '₹15k'],
    [15000000, 'INR', '₹1.5L'],
    [250000000, 'INR', '₹25L'],
    [2000000000, 'INR', '₹2Cr'],
    [250000000, 'USD', '$2.5M'],
    [-120000, 'INR', '-₹1.2k'],
  ])('%i %s → %s', (minor, currency, expected) => {
    expect(formatCompactMoney(minor, currency)).toBe(expected);
  });
});
