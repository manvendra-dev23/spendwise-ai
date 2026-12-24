import { budgetAlertText } from '../alertCopy';
import type { BudgetStatus } from '../status';

const status = (
  spentMinor: number,
  limitMinor: number,
  categoryId: string | null,
): BudgetStatus => ({
  budget: {
    id: 'b',
    categoryId,
    period: 'month',
    limitMinor,
    currency: 'INR',
    createdAt: 'x',
    updatedAt: 'x',
  },
  spentMinor,
  remainingMinor: limitMinor - spentMinor,
  ratio: spentMinor / limitMinor,
  level: 'warning',
});

describe('budget alert text', () => {
  it('warns at 80% with what is left', () => {
    const text = budgetAlertText(
      { status: status(340000, 400000, 'food'), threshold: 80 },
      'Food & Dining',
    );
    expect(text.title).toBe('Food & Dining budget: 85% used');
    expect(text.body).toMatch(/3,400.*4,000.*600 left/);
  });

  it('says by how much the overall budget is exceeded', () => {
    const text = budgetAlertText({ status: status(3250000, 3000000, null), threshold: 100 }, null);
    expect(text.title).toBe('Monthly budget used up');
    expect(text.body).toMatch(/2,500 over/);
  });

  it('exactly at the limit is "used up", not "over"', () => {
    const text = budgetAlertText({ status: status(100000, 100000, null), threshold: 100 }, null);
    expect(text.body).not.toMatch(/over/);
  });
});
