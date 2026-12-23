import type { SqlExecutor } from './executor';
import bundledMigrations from './migrations/migrations';

export interface MigrationBundle {
  journal: { entries: ReadonlyArray<{ idx: number; tag: string }> };
  migrations: Record<string, string>;
}

const STATEMENT_BREAKPOINT = '--> statement-breakpoint';

/**
 * Applies drizzle-kit generated migrations that haven't run yet, each one inside a
 * transaction, and records them in `__migrations`. Safe to call on every launch.
 */
export async function runMigrations(
  executor: SqlExecutor,
  bundle: MigrationBundle = bundledMigrations,
): Promise<string[]> {
  await executor.query(
    'CREATE TABLE IF NOT EXISTS __migrations (tag TEXT PRIMARY KEY NOT NULL, applied_at TEXT NOT NULL)',
  );
  const appliedRows = await executor.query('SELECT tag FROM __migrations');
  const alreadyApplied = new Set(appliedRows.map(row => String(row[0])));
  const newlyApplied: string[] = [];

  const entries = [...bundle.journal.entries].sort((a, b) => a.idx - b.idx);
  for (const entry of entries) {
    if (alreadyApplied.has(entry.tag)) {
      continue;
    }
    const key = `m${String(entry.idx).padStart(4, '0')}`;
    const sqlText = bundle.migrations[key];
    if (sqlText === undefined) {
      throw new Error(`Migration SQL missing for ${entry.tag} (${key})`);
    }
    const statements = sqlText
      .split(STATEMENT_BREAKPOINT)
      .map(statement => statement.trim())
      .filter(statement => statement.length > 0);

    await executor.query('BEGIN');
    try {
      for (const statement of statements) {
        await executor.query(statement);
      }
      await executor.query('INSERT INTO __migrations (tag, applied_at) VALUES (?, ?)', [
        entry.tag,
        new Date().toISOString(),
      ]);
      await executor.query('COMMIT');
    } catch (error) {
      await executor.query('ROLLBACK');
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Migration ${entry.tag} failed: ${reason}`);
    }
    newlyApplied.push(entry.tag);
  }
  return newlyApplied;
}
