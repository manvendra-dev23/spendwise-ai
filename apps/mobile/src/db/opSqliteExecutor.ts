import { open, type Scalar } from '@op-engineering/op-sqlite';
import type { SqlExecutor } from './executor';

export const DATABASE_NAME = 'spendwise.db';

/** Opens the on-device database (JSI, runs queries off the JS thread). */
export function openOpSqliteExecutor(name: string = DATABASE_NAME): SqlExecutor {
  const db = open({ name });
  // SQLite leaves foreign keys OFF unless enabled per connection.
  db.executeSync('PRAGMA foreign_keys = ON');
  // WAL: readers don't block the writer; better for UI responsiveness.
  db.executeSync('PRAGMA journal_mode = WAL');

  return {
    async query(sql, params = []) {
      const result = await db.executeRaw(sql, params as Scalar[]);
      return result.rawRows ?? [];
    },
    close: () => db.close(),
  };
}
