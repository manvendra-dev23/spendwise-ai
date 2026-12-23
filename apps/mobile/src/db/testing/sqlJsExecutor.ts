import initSqlJs, { type SqlValue } from 'sql.js';
import { createDatabase, type AppDatabase } from '../createDatabase';
import type { SqlExecutor } from '../executor';
import { runMigrations } from '../migrate';
import { seedDefaultCategories } from '../seed';

/** In-memory SQLite (WebAssembly) for Jest: same SQL engine, no device needed. */
export async function createSqlJsExecutor(): Promise<SqlExecutor> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON');

  return {
    async query(sql, params = []) {
      const statement = db.prepare(sql);
      try {
        statement.bind(params as SqlValue[]);
        const rows: unknown[][] = [];
        while (statement.step()) {
          rows.push(statement.get());
        }
        return rows;
      } finally {
        statement.free();
      }
    },
    close: () => db.close(),
  };
}

/** A fresh, migrated and seeded database: one per test. */
export async function createTestDatabase(): Promise<{ db: AppDatabase; executor: SqlExecutor }> {
  const executor = await createSqlJsExecutor();
  await runMigrations(executor);
  const db = createDatabase(executor);
  await seedDefaultCategories(db);
  return { db, executor };
}
