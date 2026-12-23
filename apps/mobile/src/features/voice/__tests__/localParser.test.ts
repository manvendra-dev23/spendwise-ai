import { parseLocally } from '../localParser';

const ctx = { today: '2026-12-23', currency: 'INR' };

describe('offline parser', () => {
  it('extracts amount, category and merchant', () => {
    const { isExpense, expenses } = parseLocally('Spent 450 rupees on lunch at Swiggy', ctx);
    expect(isExpense).toBe(true);
    expect(expenses).toHaveLength(1);
    expect(expenses[0]).toMatchObject({
      amount: 450,
      category: 'food',
      merchant: 'Swiggy',
      date: '2026-12-23',
      type: 'expense',
      confidence: 0.4,
    });
  });

  it('splits multiple amounts', () => {
    const { expenses } = parseLocally('200 on petrol and 50 on chai', ctx);
    expect(expenses.map(e => [e.amount, e.category])).toEqual([
      [200, 'transport'],
      [50, 'food'],
    ]);
  });

  it('understands k / thousand / lakh, commas and ₹', () => {
    const amount = (text: string) => parseLocally(text, ctx).expenses[0]?.amount;
    expect(amount('electricity bill 1.5k')).toBe(1500);
    expect(amount('salary 85 thousand')).toBe(85000);
    expect(amount('2 lakh in fd')).toBe(200000);
    expect(amount('rent ₹18,000')).toBe(18000);
    expect(amount('rs. 99.50 for milk')).toBe(99.5);
  });

  it('resolves yesterday / kal / parso', () => {
    const date = (text: string) => parseLocally(text, ctx).expenses[0]?.date;
    expect(date('uber 230 yesterday')).toBe('2026-12-22');
    expect(date('kal 500 ka petrol')).toBe('2026-12-22');
    expect(date('parso movie 400')).toBe('2026-12-21');
  });

  it('detects payment method and income', () => {
    const [expense] = parseLocally('got salary 60000 credited, paid via gpay', ctx).expenses;
    expect(expense).toMatchObject({ type: 'income', category: 'income', paymentMethod: 'upi' });
  });

  it('ignores future plans (same rule as the AI)', () => {
    for (const text of [
      'tomorrow I will pay 500 for the cab',
      'next week rent dena hai 18000',
      'going to buy shoes for 2000',
    ]) {
      expect(parseLocally(text, ctx)).toEqual({ isExpense: false, expenses: [] });
    }
    // "kal" = yesterday in past tense: still logged.
    expect(parseLocally('kal 500 ka petrol dalwaya', ctx).isExpense).toBe(true);
  });

  it('falls back to "other" and returns not-an-expense without a number', () => {
    expect(parseLocally('something 300', ctx).expenses[0]?.category).toBe('other');
    expect(parseLocally('had lunch at swiggy', ctx)).toEqual({ isExpense: false, expenses: [] });
    expect(parseLocally('on the 3rd of december', ctx).isExpense).toBe(false);
  });
});
