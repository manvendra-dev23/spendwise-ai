import { parseLocally } from '../localParser';
import { wordsToNumbers } from '../numberWords';

describe('wordsToNumbers', () => {
  it.each([
    // English
    ['one', '1'],
    ['seven', '7'],
    ['twelve', '12'],
    ['twenty', '20'],
    ['twenty five', '25'],
    ['ninety nine', '99'],
    ['a hundred', '100'],
    ['hundred', 'hundred'],
    ['one hundred', '100'],
    ['two hundred and fifty', '250'],
    ['four hundred fifty', '450'],
    ['fifteen hundred', '1500'],
    ['a thousand', '1000'],
    ['two thousand five hundred', '2500'],
    ['twelve thousand', '12000'],
    ['one lakh', '100000'],
    ['two lakh fifty thousand', '250000'],
    ['one crore', '10000000'],
    // digits mixed with scale words
    ['5 hundred', '500'],
    ['1 lakh 20 thousand', '120000'],
    ['2 thousand 5 hundred', '2500'],
    // Hindi (romanised)
    ['do sau', '200'],
    ['teen sau', '300'],
    ['paanch sau', '500'],
    ['ek hazaar', '1000'],
    ['teen hazaar', '3000'],
    ['das hazaar', '10000'],
    ['dedh sau', '150'],
    ['dhai sau', '250'],
    ['sava sau', '125'],
    ['dedh hazaar', '1500'],
    ['dhai hazaar', '2500'],
    ['do lakh', '200000'],
    ['ek hazaar paanch sau', '1500'],
    // in sentences
    ['spent two hundred on lunch', 'spent 200 on lunch'],
    ['chai pe do sau diye', 'chai pe 200 diye'],
    ['paid fifty, then twenty', 'paid 50, then 20'],
    ['twenty five.', '25.'],
  ])('%s → %s', (input, expected) => {
    expect(wordsToNumbers(input)).toBe(expected);
  });

  it.each([
    // Hindi words that are also everyday words stay put without a scale after them
    'do it later',
    'kal do din pehle',
    'nau baje',
    'saat log',
    // nothing numeric
    'lunch at swiggy',
    'and then',
    '450 on lunch',
    '18,000 rent',
  ])('leaves "%s" alone', input => {
    expect(wordsToNumbers(input)).toBe(input);
  });
});

describe('offline parser with spoken numbers', () => {
  const ctx = { today: '2026-12-23', currency: 'INR' };
  const amounts = (text: string) => parseLocally(text, ctx).expenses.map(e => e.amount);

  it.each([
    ['Spent two hundred and fifty on lunch', [250]],
    ['fifteen hundred for electricity bill', [1500]],
    ['petrol ke liye do sau', [200]],
    ['dhai hazaar rent', [2500]],
    ['dedh sau ka chai', [150]],
    ['two hundred on petrol and fifty on chai', [200, 50]],
    ['bought 2 coffees for 300', [300]],
    ['3 samosa ₹45', [45]],
    ['paid 60 rupees for 2 chai', [60]],
    ['one coffee for one hundred twenty', [120]],
  ])('%s → %j', (text, expected) => {
    expect(amounts(text)).toEqual(expected);
  });

  it('still ignores future plans written in words', () => {
    expect(parseLocally('tomorrow I will pay five hundred', ctx).isExpense).toBe(false);
  });
});
