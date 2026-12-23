import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy';
import type { SqlExecutor } from './executor';
import * as schema from './schema';

export type AppDatabase = SqliteRemoteDatabase<typeof schema>;

/**
 * Drizzle via its `sqlite-proxy` driver: drizzle builds the SQL, we execute it.
 * (Drizzle 0.45's built-in op-sqlite driver targets an older op-sqlite API, so this
 * thin adapter is both the fix and what lets tests swap in sql.js.)
 */
export function createDatabase(executor: SqlExecutor): AppDatabase {
  return drizzle(
    async (sql, params, method) => {
      const rows = await executor.query(sql, params);
      // For `get`, drizzle expects the single row's values (or undefined).
      if (method === 'get') {
        return { rows: rows[0] as unknown[] };
      }
      return { rows };
    },
    { schema },
  );
}
