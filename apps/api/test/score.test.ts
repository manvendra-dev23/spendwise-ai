import { describe, expect, it } from 'vitest';
import fixtures from '../eval/fixtures.json';
import { ParsedExpense } from '@spendwise/shared';
import { scoreCase, summarise, type EvalCase } from '../eval/score';

const expense = (overrides: Partial<ParsedExpense> = {}): ParsedExpense => ({
  type: 'expense',
  amount: 450,
  currency: 'INR',
  category: 'food',
  merchant: 'Swiggy',
  note: 'lunch',
  date: '2026-12-23',
  paymentMethod: null,
  confidence: 0.9,
  ...overrides,
});

const testCase: EvalCase = {
  id: 't',
  transcript: 'x',
  expect: {
    isExpense: true,
    expenses: [{ amount: 450, category: ['food', 'groceries'], merchant: 'swiggy' }],
  },
};

describe('eval scoring', () => {
  it('passes when listed fields match (merchant case-insensitive, category alternatives)', () => {
    const result = scoreCase(testCase, {
      isExpense: true,
      expenses: [expense({ category: 'groceries' })],
    });
    expect(result.pass).toBe(true);
  });

  it('reports each wrong field', () => {
    const result = scoreCase(testCase, {
      isExpense: true,
      expenses: [expense({ amount: 45, category: 'shopping' }), expense()],
    });
    expect(result.pass).toBe(false);
    expect(result.problems).toHaveLength(3); // count, amount, category
    expect(summarise([result]).fieldAccuracy).toMatchObject({ amount: 0, merchant: 100 });
  });

  it('has 50+ fixtures with unique ids and valid categories', () => {
    const cases = fixtures.cases as EvalCase[];
    expect(cases.length).toBeGreaterThanOrEqual(50);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    for (const c of cases) {
      for (const e of c.expect.expenses ?? []) {
        for (const category of [e.category ?? 'other'].flat()) {
          expect(ParsedExpense.shape.category.safeParse(category).success).toBe(true);
        }
      }
    }
  });
});
