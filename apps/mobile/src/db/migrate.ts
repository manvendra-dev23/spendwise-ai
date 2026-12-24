import type { SqlExecutor } from './executor';
import bundledMigrations from './migrations/migrations';

export interface MigrationBundle {
  journal: { entries: ReadonlyArray<{ idx: number; tag: string }> };
  migrations: Record<string, string>;
}

const STATEMENT_BREAKPOINT = '--> statement-breakpoint';

/** "0002_budgets" → 2. drizzle-kit prefixes every tag with its journal index. */
const indexOfTag = (tag: string): number | null => {
  const match = /^(\d+)_/.exec(tag);
  return match?.[1] ? Number(match[1]) : null;
};

/**
 * Applies drizzle-kit generated migrations that haven't run yet, each one inside a
 * transaction, and records them in `__migrations`. Safe to call on every launch.
 *
 * A migration counts as applied by its index ("0002"), not its full name:
 * drizzle-kit picks random names that we rename, and a renamed migration that
 * already ran on a device must not run again.
 */
export async function runMigrations(
  executor: SqlExecutor,
  bundle: MigrationBundle = bundledMigrations,
): Promise<string[]> {
  await executor.query(
    'CREATE TABLE IF NOT EXISTS __migrations (tag TEXT PRIMARY KEY NOT NULL, applied_at TEXT NOT NULL)',
  );
  const appliedRows = await executor.query('SELECT tag FROM __migrations');
  const appliedIndexes = new Set(appliedRows.map(row => indexOfTag(String(row[0]))));
  const newlyApplied: string[] = [];

  const entries = [...bundle.journal.entries].sort((a, b) => a.idx - b.idx);
  for (const entry of entries) {
    if (appliedIndexes.has(entry.idx)) {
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
