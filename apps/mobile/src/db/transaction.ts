import type { AppDatabase } from './createDatabase';

type Tx = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];
export type Transaction = Tx;

const queues = new WeakMap<AppDatabase, Promise<unknown>>();

/**
 * Runs `fn` in a SQLite transaction, one transaction at a time per database.
 *
 * There is a single SQLite connection, and drizzle's proxy driver issues plain
 * BEGIN/COMMIT. Two overlapping async transactions (e.g. the outbox runner
 * applying AI results while the user saves) would fail with "cannot start a
 * transaction within a transaction", so they queue here instead.
 */
export function inTransaction<T>(db: AppDatabase, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const previous = queues.get(db) ?? Promise.resolve();
  const run = previous.then(() => db.transaction(fn));
  queues.set(
    db,
    run.catch(() => undefined),
  );
  return run;
}
