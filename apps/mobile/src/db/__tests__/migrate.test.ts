import { runMigrations } from '../migrate';
import { createSqlJsExecutor } from '../testing/sqlJsExecutor';

describe('runMigrations', () => {
  it('creates the tables and records the migration', async () => {
    const executor = await createSqlJsExecutor();
    const applied = await runMigrations(executor);
    expect(applied).toEqual(['0000_init']);

    const tables = await executor.query(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    );
    expect(tables.map(row => row[0])).toEqual(
      expect.arrayContaining(['__migrations', 'categories', 'expenses']),
    );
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
