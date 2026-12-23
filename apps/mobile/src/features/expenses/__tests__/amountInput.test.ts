import {
  applyKeypadKey,
  formatAmountDisplay,
  minorToRawInput,
  type KeypadKey,
} from '../amountInput';

const type = (keys: KeypadKey[], decimals = 2) =>
  keys.reduce((raw, key) => applyKeypadKey(raw, key, decimals), '');

describe('applyKeypadKey', () => {
  it('types a normal amount', () => {
    expect(type(['4', '5', '0'])).toBe('450');
    expect(type(['4', '5', '0', '.', '5'])).toBe('450.5');
  });

  it('allows only one decimal point and at most 2 decimals', () => {
    expect(type(['1', '.', '.', '2', '3', '4'])).toBe('1.23');
  });

  it('starts "." as "0."', () => {
    expect(type(['.', '5'])).toBe('0.5');
  });

  it('prevents leading zeros', () => {
    expect(type(['0', '0'])).toBe('0');
    expect(type(['0', '7'])).toBe('7');
  });

  it('caps the whole part at 9 digits', () => {
    expect(type(Array<KeypadKey>(12).fill('9'))).toBe('999999999');
  });

  it('backspaces, including past the decimal point', () => {
    expect(type(['1', '2', '.', '5', 'backspace', 'backspace'])).toBe('12');
    expect(type(['backspace'])).toBe('');
  });

  it('ignores "." for currencies without decimals', () => {
    expect(type(['5', '.', '0'], 0)).toBe('50');
  });
});

describe('formatAmountDisplay', () => {
  it.each([
    ['', '0'],
    ['450', '450'],
    ['1234567', '12,34,567'],
    ['1234567.', '12,34,567.'],
    ['1234.5', '1,234.5'],
  ])('%p → %p', (raw, display) => {
    expect(formatAmountDisplay(raw)).toBe(display);
  });
});

describe('minorToRawInput', () => {
  it.each([
    [45000, '450'],
    [45050, '450.5'],
    [45005, '450.05'],
    [5, '0.05'],
  ])('%p → %p', (minor, raw) => {
    expect(minorToRawInput(minor)).toBe(raw);
  });

  it('handles zero-decimal currencies', () => {
    expect(minorToRawInput(1500, 0)).toBe('1500');
  });
});
