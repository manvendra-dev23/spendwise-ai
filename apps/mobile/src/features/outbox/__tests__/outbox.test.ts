import type { ParseRequest, ParseResponse } from '@spendwise/shared';
import { createTestDatabase } from '../../../db/testing/sqlJsExecutor';
import { ApiClientError } from '../../../services/api/errors';
import { createExpenseRepository } from '../../expenses/repository';
import type { ExpenseInput } from '../../expenses/types';
import { planReparse } from '../reparse';
import { createOutboxRepository } from '../repository';
import { backoffMs, createOutboxRunner } from '../runner';

let clock = new Date('2026-12-23T08:00:00.000Z');
let seq = 0;
const now = () => clock;
const newId = () => `id-${String(++seq).padStart(4, '0')}`;

async function setup() {
  const { db } = await createTestDatabase();
  const expenses = createExpenseRepository(db, { now, newId, timeZone: () => 'Asia/Kolkata' });
  const outbox = createOutboxRepository(db, { now });
  return { db, expenses, outbox };
}

const occurredAt = new Date(2026, 11, 23, 13, 30);
const localInput = (overrides: Partial<ExpenseInput> = {}): ExpenseInput => ({
  amountMinor: 45000,
  categoryId: 'other',
  occurredAt,
  merchant: null,
  source: 'voice',
  rawTranscript: 'spent 450 on lunch at swiggy',
  parseStatus: 'local',
  ...overrides,
});
const reparse = {
  transcript: 'spent 450 on lunch at swiggy',
  now: '2026-12-23T13:30:00+05:30',
  tz: 'Asia/Kolkata',
  currency: 'INR',
};

const aiExpense = (overrides: Partial<ParseResponse['expenses'][number]> = {}) => ({
  type: 'expense' as const,
  amount: 450,
  currency: 'INR',
  category: 'food' as const,
  merchant: 'Swiggy',
  note: 'lunch',
  date: '2026-12-23',
  paymentMethod: null,
  confidence: 0.95,
  ...overrides,
});

beforeEach(() => {
  clock = new Date('2026-12-23T08:00:00.000Z');
  seq = 0;
});

describe('saving a voice batch', () => {
  it('writes the expenses and their reparse job together', async () => {
    const { expenses, outbox } = await setup();
    const saved = await expenses.createMany([localInput(), localInput({ amountMinor: 8000 })], {
      reparse,
    });
    expect(saved.map(e => e.parseStatus)).toEqual(['local', 'local']);
    const [job] = await outbox.listDue();
    expect(job?.kind).toBe('reparse');
    expect(JSON.parse(job!.payload).expenseIds).toEqual(saved.map(e => e.id));
  });

  it('rolls back everything if one expense is invalid (no orphan job)', async () => {
    const { expenses, outbox } = await setup();
    await expect(
      expenses.createMany([localInput(), localInput({ categoryId: 'no-such-category' })], {
        reparse,
      }),
    ).rejects.toThrow();
    expect(await expenses.listRecent(10)).toHaveLength(0);
    expect(await outbox.pendingCount()).toBe(0);
  });

  it('queues overlapping transactions instead of failing', async () => {
    const { expenses, outbox } = await setup();
    await Promise.all([
      expenses.createMany([localInput()], { reparse }),
      expenses.createMany([localInput({ amountMinor: 100 })], { reparse }),
      expenses.createMany([localInput({ amountMinor: 200 })]),
    ]);
    expect(await expenses.listRecent(10)).toHaveLength(3);
    expect(await outbox.pendingCount()).toBe(2);
  });

  it('a human edit marks an on-device parse as checked', async () => {
    const { expenses } = await setup();
    const [saved] = await expenses.createMany([localInput()], { reparse });
    const edited = await expenses.update(saved!.id, { note: 'team lunch' });
    expect(edited.parseStatus).toBe('manual');
    const llm = await expenses.create(localInput({ parseStatus: 'llm' }));
    expect((await expenses.update(llm.id, { note: 'x' })).parseStatus).toBe('llm');
  });
});

describe('planReparse: labels yes, money never', () => {
  const local = (id: string, amountMinor: number) =>
    ({
      id,
      amountMinor,
      currency: 'INR',
      parseStatus: 'local',
      merchant: 'Swiggy',
      note: null,
      paymentMethod: 'upi',
      occurredAt: occurredAt.toISOString(),
    } as never);

  it('refines labels of expenses whose amount matches, keeping the time of day', () => {
    const plan = planReparse([local('a', 45000)], {
      isExpense: true,
      expenses: [aiExpense({ merchant: null, date: '2026-12-22' })],
    });
    expect(plan.review).toEqual([]);
    expect(plan.updates[0]).toMatchObject({
      id: 'a',
      categoryId: 'food',
      merchant: 'Swiggy', // kept: the AI found none
      paymentMethod: 'upi', // kept
      localDate: '2026-12-22',
    });
    expect(new Date(plan.updates[0]!.occurredAt).getHours()).toBe(13);
  });

  it('matches by amount, not position, and flags the rest', () => {
    const plan = planReparse([local('a', 20000), local('b', 5000), local('c', 999)], {
      isExpense: true,
      expenses: [
        aiExpense({ amount: 50, category: 'food' }),
        aiExpense({ amount: 200, category: 'transport' }),
      ],
    });
    expect(plan.updates.map(u => [u.id, u.categoryId])).toEqual([
      ['a', 'transport'],
      ['b', 'food'],
    ]);
    expect(plan.review).toEqual(['c']);
  });

  it('flags everything when the AI says it is not an expense', () => {
    expect(planReparse([local('a', 45000)], { isExpense: false, expenses: [] })).toEqual({
      updates: [],
      review: ['a'],
    });
  });
});

describe('outbox runner', () => {
  function runnerFor(
    env: Awaited<ReturnType<typeof setup>>,
    parse: (r: ParseRequest) => Promise<ParseResponse>,
  ) {
    return createOutboxRunner({
      outbox: env.outbox,
      getExpenses: ids => env.expenses.getByIds(ids),
      parse,
      locale: 'en-IN',
      now,
      random: () => 0.5,
    });
  }

  it('re-parses with the original context and applies the result', async () => {
    const env = await setup();
    const [saved] = await env.expenses.createMany([localInput()], { reparse });
    const parse = jest.fn(async () => ({ isExpense: true, expenses: [aiExpense()] }));
    const result = await runnerFor(env, parse).run();

    expect(parse).toHaveBeenCalledWith({ ...reparse, locale: 'en-IN' });
    expect(result).toEqual({ improved: 1, needsReview: 0, nextDueAt: null });
    expect(await env.expenses.getById(saved!.id)).toMatchObject({
      categoryId: 'food',
      merchant: 'Swiggy',
      parseStatus: 'llm',
      amountMinor: 45000,
    });
    expect(await env.outbox.pendingCount()).toBe(0);
  });

  it('backs off when offline, without flagging anything, and stops early', async () => {
    const env = await setup();
    await env.expenses.createMany([localInput()], { reparse });
    await env.expenses.createMany([localInput({ amountMinor: 100 })], { reparse });
    const parse = jest.fn(async (): Promise<ParseResponse> => {
      throw new ApiClientError('network', 'offline', true);
    });
    const result = await runnerFor(env, parse).run();

    expect(parse).toHaveBeenCalledTimes(1); // second job not attempted
    expect(result.improved + result.needsReview).toBe(0);
    // The untried second job is still due; the first was pushed back (2s base, equal jitter at 0.5).
    expect(result.nextDueAt?.toISOString()).toBe('2026-12-23T08:00:00.000Z');
    const due = await env.outbox.listDue();
    expect(due).toHaveLength(1);
    clock = new Date('2026-12-23T08:00:01.500Z');
    expect(await env.outbox.listDue()).toHaveLength(2);
  });

  it('retries a backed-off job at once when the app opens or reconnects', async () => {
    const env = await setup();
    await env.expenses.createMany([localInput()], { reparse });
    let online = false;
    const parse = jest.fn(async (): Promise<ParseResponse> => {
      if (!online) throw new ApiClientError('network', 'offline', true);
      return { isExpense: true, expenses: [aiExpense()] };
    });
    const runner = runnerFor(env, parse);
    await runner.run(); // fails, pushed back
    online = true;
    expect((await runner.run()).improved).toBe(0); // timer-style run: not due yet
    expect(parse).toHaveBeenCalledTimes(1);
    expect((await runner.run({ ignoreSchedule: true })).improved).toBe(1);
  });

  it('hands expenses to the user when retrying cannot help', async () => {
    const env = await setup();
    const [saved] = await env.expenses.createMany([localInput()], { reparse });
    const parse = async (): Promise<ParseResponse> => {
      throw new ApiClientError('http', 'bad request', false, 400, 'VALIDATION_ERROR');
    };
    expect((await runnerFor(env, parse).run()).needsReview).toBe(1);
    expect((await env.expenses.getById(saved!.id))?.parseStatus).toBe('needs_review');
    expect(await env.outbox.pendingCount()).toBe(0);
  });

  it('gives up on jobs older than a week', async () => {
    const env = await setup();
    const [saved] = await env.expenses.createMany([localInput()], { reparse });
    clock = new Date('2026-12-31T09:00:00.000Z');
    const parse = async (): Promise<ParseResponse> => {
      throw new ApiClientError('network', 'offline', true);
    };
    await runnerFor(env, parse).run();
    expect((await env.expenses.getById(saved!.id))?.parseStatus).toBe('needs_review');
  });

  it('leaves expenses the user already edited alone, and drops the job', async () => {
    const env = await setup();
    const [saved] = await env.expenses.createMany([localInput()], { reparse });
    await env.expenses.update(saved!.id, { categoryId: 'health' });
    const parse = jest.fn();
    await runnerFor(env, parse).run();
    expect(parse).not.toHaveBeenCalled();
    expect((await env.expenses.getById(saved!.id))?.categoryId).toBe('health');
    expect(await env.outbox.pendingCount()).toBe(0);
  });

  it('shares one run between concurrent triggers', async () => {
    const env = await setup();
    await env.expenses.createMany([localInput()], { reparse });
    const parse = jest.fn(async () => ({ isExpense: true, expenses: [aiExpense()] }));
    const runner = runnerFor(env, parse);
    const [a, b] = await Promise.all([runner.run(), runner.run()]);
    expect(a).toBe(b);
    expect(parse).toHaveBeenCalledTimes(1);
  });
});

describe('backoff', () => {
  it('doubles with jitter and caps at 30 minutes', () => {
    expect(backoffMs(1, () => 0)).toBe(1000);
    expect(backoffMs(1, () => 1)).toBe(2000);
    expect(backoffMs(5, () => 0.5)).toBe(24000);
    expect(backoffMs(40, () => 1)).toBe(30 * 60 * 1000);
  });
});
