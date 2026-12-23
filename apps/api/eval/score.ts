import type { ParseResponse, ParsedExpense } from '@spendwise/shared';

type Scored = Exclude<keyof ParsedExpense, 'category' | 'confidence' | 'note'>;
export type ExpectedExpense = Partial<Pick<ParsedExpense, Scored>> & {
  category?: ParsedExpense['category'] | ParsedExpense['category'][];
};

export interface EvalCase {
  id: string;
  transcript: string;
  expect: { isExpense: boolean; expenses?: ExpectedExpense[] };
}

export interface CaseResult {
  id: string;
  pass: boolean;
  /** field -> [checked, correct] counts for this case. */
  fields: Record<string, [number, number]>;
  problems: string[];
}

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Scores one model answer against expectations. Expenses are compared in order
 * (the prompt asks for spoken order). Only fields present in the expectation are
 * checked, so fixtures stay robust to harmless differences like the note text.
 */
export function scoreCase(testCase: EvalCase, actual: ParseResponse): CaseResult {
  const fields: Record<string, [number, number]> = {};
  const problems: string[] = [];
  const check = (field: string, ok: boolean, detail: string) => {
    const [n, c] = fields[field] ?? [0, 0];
    fields[field] = [n + 1, c + (ok ? 1 : 0)];
    if (!ok) problems.push(detail);
  };

  check(
    'isExpense',
    actual.isExpense === testCase.expect.isExpense,
    `isExpense: expected ${testCase.expect.isExpense}, got ${actual.isExpense}`,
  );
  const expected = testCase.expect.expenses ?? [];
  if (testCase.expect.isExpense) {
    check(
      'count',
      actual.expenses.length === expected.length,
      `count: expected ${expected.length}, got ${actual.expenses.length}`,
    );
  }

  expected.forEach((want, i) => {
    const got = actual.expenses[i];
    for (const [field, value] of Object.entries(want)) {
      const gotValue = got?.[field as keyof ParsedExpense];
      let ok: boolean;
      if (field === 'category') {
        ok = (Array.isArray(value) ? value : [value]).includes(
          gotValue as ParsedExpense['category'],
        );
      } else if (field === 'merchant') {
        ok = norm(gotValue as string | null) === norm(value as string);
      } else if (field === 'amount') {
        ok = typeof gotValue === 'number' && Math.abs(gotValue - (value as number)) < 0.005;
      } else {
        ok = gotValue === value;
      }
      check(
        field,
        ok,
        `#${i} ${field}: expected ${JSON.stringify(value)}, got ${JSON.stringify(gotValue)}`,
      );
    }
  });

  return { id: testCase.id, pass: problems.length === 0, fields, problems };
}

export function summarise(results: CaseResult[]) {
  const totals: Record<string, [number, number]> = {};
  for (const r of results) {
    for (const [field, [n, c]] of Object.entries(r.fields)) {
      const [tn, tc] = totals[field] ?? [0, 0];
      totals[field] = [tn + n, tc + c];
    }
  }
  return {
    cases: results.length,
    passed: results.filter((r) => r.pass).length,
    fieldAccuracy: Object.fromEntries(
      Object.entries(totals).map(([field, [n, c]]) => [field, Math.round((c / n) * 1000) / 10]),
    ),
  };
}
