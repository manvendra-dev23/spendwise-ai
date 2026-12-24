import type { ParseRequest, ParseResponse } from '@spendwise/shared';
import { ApiClientError } from '../../services/api/errors';
import type { Expense } from '../expenses/types';
import { planReparse } from './reparse';
import type { OutboxRepository } from './repository';
import { ReparsePayload } from './types';

/** Retries back off to at most this. Transport problems never "give up". */
const MAX_DELAY_MS = 30 * 60 * 1000;
/** After this, a job that still can't run hands its expenses to the user. */
const MAX_JOB_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Exponential backoff with "equal jitter": half fixed, half random. */
export function backoffMs(attempts: number, random: () => number = Math.random): number {
  const base = Math.min(2 ** attempts * 1000, MAX_DELAY_MS);
  return Math.round(base / 2 + random() * (base / 2));
}

export interface RunnerDeps {
  outbox: Pick<
    OutboxRepository,
    'listDue' | 'reschedule' | 'remove' | 'completeReparse' | 'nextDueAt'
  >;
  getExpenses: (ids: string[]) => Promise<Expense[]>;
  parse: (request: ParseRequest) => Promise<ParseResponse>;
  locale: string;
  now?: () => Date;
  random?: () => number;
}

export interface RunResult {
  improved: number;
  needsReview: number;
  /** When to wake up again for jobs still waiting, or null. */
  nextDueAt: Date | null;
}

/**
 * Drains due outbox jobs. Safe to call often (app start, foreground, reconnect,
 * after a save): concurrent calls share the run in progress.
 *
 * Failure policy:
 * - network / timeout / retryable server errors: back off and try again later
 *   (counts attempts for the delay, never gives up on its own);
 * - errors retrying can't fix (4xx, invalid response): flag for review now;
 * - a job older than 7 days: flag for review rather than wait forever.
 */
export function createOutboxRunner({
  outbox,
  getExpenses,
  parse,
  locale,
  now = () => new Date(),
  random = Math.random,
}: RunnerDeps) {
  let inFlight: Promise<RunResult> | null = null;

  async function processAll(ignoreSchedule: boolean): Promise<RunResult> {
    let improved = 0;
    let needsReview = 0;
    const jobs = await outbox.listDue(10, { ignoreSchedule });

    for (const job of jobs) {
      const payload = ReparsePayload.safeParse(safeJson(job.payload));
      if (job.kind !== 'reparse' || !payload.success) {
        await outbox.remove(job.id); // unreadable: nothing useful can be done
        continue;
      }
      const locals = (await getExpenses(payload.data.expenseIds)).filter(
        expense => expense.parseStatus === 'local',
      );
      if (locals.length === 0) {
        await outbox.remove(job.id); // all edited, reviewed or deleted by the user
        continue;
      }

      try {
        const response = await parse({
          transcript: payload.data.transcript,
          now: payload.data.now,
          tz: payload.data.tz,
          currency: payload.data.currency,
          locale,
        });
        const plan = planReparse(locals, response);
        await outbox.completeReparse(job.id, plan.updates, plan.review);
        improved += plan.updates.length;
        needsReview += plan.review.length;
      } catch (error) {
        const retryable = error instanceof ApiClientError ? error.retryable : true;
        const tooOld = now().getTime() - Date.parse(job.createdAt) > MAX_JOB_AGE_MS;
        if (!retryable || tooOld) {
          await outbox.completeReparse(
            job.id,
            [],
            locals.map(expense => expense.id),
          );
          needsReview += locals.length;
          continue;
        }
        const attempts = job.attempts + 1;
        const message = error instanceof Error ? error.message : String(error);
        await outbox.reschedule(
          job.id,
          attempts,
          new Date(now().getTime() + backoffMs(attempts, random)),
          message.slice(0, 200),
        );
        // Offline: the remaining jobs would fail the same way; stop for now.
        if (error instanceof ApiClientError && error.isOffline) break;
      }
    }
    return { improved, needsReview, nextDueAt: await outbox.nextDueAt() };
  }

  return {
    /**
     * `ignoreSchedule`: something just changed (app opened, back online, new job),
     * so try every waiting job now instead of when its backoff says. Timer-driven
     * runs keep the schedule. Offline still stops after the first failure.
     */
    run({ ignoreSchedule = false }: { ignoreSchedule?: boolean } = {}): Promise<RunResult> {
      inFlight ??= processAll(ignoreSchedule).finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
  };
}

export type OutboxRunner = ReturnType<typeof createOutboxRunner>;

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
