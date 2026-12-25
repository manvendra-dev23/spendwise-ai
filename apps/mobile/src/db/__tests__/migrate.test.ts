import { runMigrations } from '../migrate';
import bundle from '../migrations/migrations';
import { createSqlJsExecutor } from '../testing/sqlJsExecutor';

describe('runMigrations', () => {
  it('creates the tables and records the migration', async () => {
    const executor = await createSqlJsExecutor();
    const applied = await runMigrations(executor);
    expect(applied).toEqual(['0000_init', '0001_outbox', '0002_budgets', '0003_query_indexes']);

    const tables = await executor.query(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    );
    expect(tables.map(row => row[0])).toEqual(
      expect.arrayContaining(['__migrations', 'categories', 'expenses', 'outbox', 'budgets']),
    );
  });

  it('upgrades an existing Phase 1 database (only the new migrations run)', async () => {
    const executor = await createSqlJsExecutor();
    const phase1 = {
      journal: { entries: bundle.journal.entries.filter((e: { idx: number }) => e.idx === 0) },
      migrations: bundle.migrations,
    };
    expect(await runMigrations(executor, phase1)).toEqual(['0000_init']);
    expect(await runMigrations(executor)).toEqual([
      '0001_outbox',
      '0002_budgets',
      '0003_query_indexes',
    ]);
  });

  it('treats a migration renamed after it ran as applied (matched by index, not name)', async () => {
    const executor = await createSqlJsExecutor();
    const before = {
      journal: {
        entries: bundle.journal.entries.map((e: { idx: number; tag: string }) =>
          e.idx === 2 ? { ...e, tag: '0002_random_drizzle_name' } : e,
        ),
      },
      migrations: bundle.migrations,
    };
    await runMigrations(executor, before);
    // Same migration, final name: must not try to CREATE TABLE budgets again.
    expect(await runMigrations(executor)).toEqual([]);
  });

  it('is idempotent: a second run applies nothing', async () => {
    const executor = await createSqlJsExecutor();
    await runMigrations(executor);
    expect(await runMigrations(executor)).toEqual([]);
  });

  it('rolls back a failing migration and reports which one failed', async () => {
    const executor = await createSqlJsExecutor();
    const broken = {
      journal: { entries: [{ idx: 0, tag: '0000_broken' }] },
      migrations: {
        m0000: 'CREATE TABLE ok_table (id INTEGER);--> statement-breakpoint\nNOT VALID SQL',
      },
    };
    await expect(runMigrations(executor, broken)).rejects.toThrow('Migration 0000_broken failed');
    const tables = await executor.query("SELECT name FROM sqlite_master WHERE name = 'ok_table'");
    expect(tables).toHaveLength(0);
  });
});
