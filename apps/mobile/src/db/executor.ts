/**
 * The only thing the database layer needs from a SQLite engine: run one statement
 * and return its rows as arrays of column values.
 *
 * Two implementations:
 *  - op-sqlite on the device (opSqliteExecutor.ts)
 *  - sql.js (SQLite compiled to WebAssembly) in Jest (testing/sqlJsExecutor.ts)
 * so repositories run against a REAL SQLite in unit tests.
 */
export interface SqlExecutor {
  query(sql: string, params?: readonly unknown[]): Promise<unknown[][]>;
  close?(): void;
}
