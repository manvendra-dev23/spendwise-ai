import { createTestDatabase } from '../../../db/testing/sqlJsExecutor';
import { createBudgetRepository } from '../../budgets/repository';
import { createExpenseRepository } from '../../expenses/repository';
import { csvField, expensesToCsv, formatPlainAmount, utf8ToBase64 } from '../csv';
import { createDataRepository } from '../repository';

describe('csv', () => {
  it.each([
    ['plain', 'plain'],
    ['a,b', '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ['two\nlines', '"two\nlines"'],
    [null, ''],
    [450, '450'],
  ])('field %j → %j', (input, expected) => {
    expect(csvField(input as string | number | null)).toBe(expected);
  });

  it('writes plain decimal amounts', () => {
    expect(formatPlainAmount(45000, 'INR')).toBe('450.00');
    expect(formatPlainAmount(5, 'INR')).toBe('0.05');
    expect(formatPlainAmount(1200, 'JPY')).toBe('1200');
  });

  it.each([
    ['hello', 'aGVsbG8='],
    ['₹450, chai', '4oK5NDUwLCBjaGFp'],
    ['चाय 20', '4KSa4KS+4KSvIDIw'],
    ['ok 👍', 'b2sg8J+RjQ=='],
    ['', ''],
  ])('encodes UTF-8 %j to base64 (same as Node)', (text, expected) => {
    expect(utf8ToBase64(text)).toBe(expected);
  });
});

describe('data repository', () => {
  async function setup() {
    const { db } = await createTestDatabase();
    let seq = 0;
    const expenses = createExpenseRepository(db, {
      now: () => new Date('2026-12-25T08:00:00.000Z'),
      newId: () => `e-${++seq}`,
      timeZone: () => 'Asia/Kolkata',
    });
    return { db, expenses, budgets: createBudgetRepository(db), data: createDataRepository(db) };
  }

  it('exports every visible expense, oldest first, as CSV', async () => {
    const { expenses, data } = await setup();
    const [, deleted] = await expenses.createMany([
      {
        amountMinor: 45000,
        categoryId: 'food',
        occurredAt: new Date(2026, 11, 24, 13, 5),
        merchant: 'Swiggy, Koramangala',
        source: 'voice',
        rawTranscript: 'spent 450 on lunch at swiggy',
        paymentMethod: 'upi',
      },
      { amountMinor: 100, categoryId: 'other', occurredAt: new Date(2026, 11, 24, 9) },
      { amountMinor: 8000, categoryId: 'transport', occurredAt: new Date(2026, 11, 20, 18, 30) },
    ]);
    await expenses.softDelete(deleted!.id);
    const rows = await data.listAllExpenses();
    const csv = expensesToCsv(
      rows,
      new Map([
        ['food', { name: 'Food & Dining' }],
        ['transport', { name: 'Transport' }],
      ]),
    );
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe('2026-12-20,18:30,expense,80.00,INR,Transport,,,,manual,');
    expect(lines[2]).toBe(
      '2026-12-24,13:05,expense,450.00,INR,Food & Dining,"Swiggy, Koramangala",,upi,voice,spent 450 on lunch at swiggy',
    );
  });

  it('erase removes expenses (even soft-deleted ones), budgets and queued jobs, keeps categories', async () => {
    const { db, expenses, budgets, data } = await setup();
    const [first] = await expenses.createMany(
      [{ amountMinor: 100, categoryId: 'food', occurredAt: new Date(2026, 11, 24, 12) }],
      {
        reparse: {
          transcript: 'x',
          now: '2026-12-24T12:00:00+05:30',
          tz: 'Asia/Kolkata',
          currency: 'INR',
        },
      },
    );
    await expenses.softDelete(first!.id);
    await budgets.set({ categoryId: null, limitMinor: 100, currency: 'INR' });

    await data.eraseEverything();

    const count = async (table: string) => {
      const rows = await db.all<{ n: number }>(`SELECT count(*) AS n FROM ${table}`);
      return Number(Object.values(rows[0] ?? {})[0]);
    };
    expect(await count('expenses')).toBe(0);
    expect(await count('budgets')).toBe(0);
    expect(await count('outbox')).toBe(0);
    expect(await count('categories')).toBeGreaterThan(10);
  });
});
