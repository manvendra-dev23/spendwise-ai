import { createTestDatabase } from '../../../db/testing/sqlJsExecutor';
import { createExpenseRepository, type ExpenseRepository } from '../repository';
import { ExpenseValidationError } from '../validation';

let clock: Date;
let idCounter: number;
let repo: ExpenseRepository;

beforeEach(async () => {
  const { db } = await createTestDatabase();
  clock = new Date(2026, 11, 24, 20, 0);
  idCounter = 0;
  repo = createExpenseRepository(db, {
    now: () => clock,
    newId: () => `id-${String(++idCounter).padStart(3, '0')}`,
    timeZone: () => 'Asia/Kolkata',
  });
});

const on = (day: number, hour = 12, month = 11) => new Date(2026, month, day, hour);

describe('create', () => {
  it('saves an expense with derived fields filled in', async () => {
    const expense = await repo.create({
      amountMinor: 45000,
      categoryId: 'food',
      occurredAt: on(24, 13),
      merchant: '  Swiggy ',
      note: '',
      paymentMethod: 'upi',
    });
    expect(expense).toMatchObject({
      id: 'id-001',
      type: 'expense',
      amountMinor: 45000,
      currency: 'INR',
      categoryId: 'food',
      merchant: 'Swiggy',
      note: null,
      paymentMethod: 'upi',
      localDate: '2026-12-24',
      tz: 'Asia/Kolkata',
      source: 'manual',
      parseStatus: 'manual',
      deletedAt: null,
    });
    expect(expense.occurredAt).toBe(on(24, 13).toISOString());
  });

  it('marks the income category as income', async () => {
    const income = await repo.create({
      amountMinor: 5000000,
      categoryId: 'income',
      occurredAt: on(1),
    });
    expect(income.type).toBe('income');
  });

  it.each([0, -100, 12.5, Number.NaN])('rejects amount %p', async amountMinor => {
    await expect(
      repo.create({ amountMinor, categoryId: 'food', occurredAt: on(1) }),
    ).rejects.toBeInstanceOf(ExpenseValidationError);
  });

  it('rejects an unknown category (foreign key)', async () => {
    await expect(
      repo.create({ amountMinor: 100, categoryId: 'snacks', occurredAt: on(1) }),
    ).rejects.toMatchObject({
      // drizzle wraps the SQLite error ("Failed query: …") and keeps it as `cause`
      cause: expect.objectContaining({ message: expect.stringMatching(/FOREIGN KEY/i) }),
    });
  });

  it('rejects an over-long note', async () => {
    await expect(
      repo.create({
        amountMinor: 100,
        categoryId: 'food',
        occurredAt: on(1),
        note: 'x'.repeat(141),
      }),
    ).rejects.toBeInstanceOf(ExpenseValidationError);
  });
});

describe('update', () => {
  it('changes fields, re-derives local date and type, and bumps updatedAt', async () => {
    const created = await repo.create({ amountMinor: 100, categoryId: 'food', occurredAt: on(24) });
    clock = new Date(2026, 11, 25, 9, 0);

    const updated = await repo.update(created.id, {
      amountMinor: 250,
      categoryId: 'income',
      occurredAt: on(20),
      merchant: 'Refund',
    });

    expect(updated).toMatchObject({
      amountMinor: 250,
      categoryId: 'income',
      type: 'income',
      localDate: '2026-12-20',
      merchant: 'Refund',
      createdAt: new Date(2026, 11, 24, 20, 0).toISOString(),
      updatedAt: clock.toISOString(),
    });
  });

  it('fails for a deleted expense', async () => {
    const created = await repo.create({ amountMinor: 100, categoryId: 'food', occurredAt: on(24) });
    await repo.softDelete(created.id);
    await expect(repo.update(created.id, { amountMinor: 5 })).rejects.toThrow('not found');
  });
});

describe('soft delete & restore', () => {
  it('hides a deleted expense everywhere and brings it back on restore', async () => {
    const created = await repo.create({ amountMinor: 100, categoryId: 'food', occurredAt: on(24) });

    await repo.softDelete(created.id);
    expect(await repo.getById(created.id)).toBeUndefined();
    expect(await repo.listByMonth('2026-12')).toHaveLength(0);
    expect((await repo.monthSummary('2026-12')).spentMinor).toBe(0);

    await repo.restore(created.id);
    expect(await repo.getById(created.id)).toBeDefined();
    expect((await repo.monthSummary('2026-12')).spentMinor).toBe(100);
  });
});

describe('queries', () => {
  beforeEach(async () => {
    await repo.create({ amountMinor: 45000, categoryId: 'food', occurredAt: on(24, 13) });
    await repo.create({ amountMinor: 8000, categoryId: 'transport', occurredAt: on(24, 9) });
    await repo.create({ amountMinor: 120000, categoryId: 'food', occurredAt: on(2) });
    await repo.create({ amountMinor: 5000000, categoryId: 'income', occurredAt: on(1) });
    await repo.create({ amountMinor: 99900, categoryId: 'shopping', occurredAt: on(30, 12, 10) }); // 30 Nov
    await repo.create({ amountMinor: 1500, categoryId: 'food', occurredAt: on(1, 12, 0) }); // 1 Jan 2026
  });

  it('lists one month, newest first by day then time', async () => {
    const december = await repo.listByMonth('2026-12');
    expect(december.map(e => [e.localDate, e.amountMinor])).toEqual([
      ['2026-12-24', 45000],
      ['2026-12-24', 8000],
      ['2026-12-02', 120000],
      ['2026-12-01', 5000000],
    ]);
  });

  it('respects month boundaries', async () => {
    expect((await repo.listByMonth('2026-11')).map(e => e.categoryId)).toEqual(['shopping']);
    expect(await repo.listByMonth('2027-01')).toEqual([]);
  });

  it('summarises a month in SQL: totals, counts and categories biggest-first', async () => {
    expect(await repo.monthSummary('2026-12')).toEqual({
      monthKey: '2026-12',
      spentMinor: 173000,
      incomeMinor: 5000000,
      expenseCount: 3,
      incomeCount: 1,
      byCategory: [
        { categoryId: 'food', totalMinor: 165000, count: 2 },
        { categoryId: 'transport', totalMinor: 8000, count: 1 },
      ],
    });
  });

  it('lists the most recent expenses across months', async () => {
    const recent = await repo.listRecent(2);
    expect(recent.map(e => e.amountMinor)).toEqual([45000, 8000]);
  });
});

describe('categories', () => {
  it('returns the seeded defaults in order', async () => {
    const list = await repo.listCategories();
    expect(list).toHaveLength(15);
    expect(list[0]).toMatchObject({ id: 'food', emoji: '🍔', isDefault: true, archived: false });
  });
});
