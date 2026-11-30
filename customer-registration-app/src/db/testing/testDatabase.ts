import initSqlJs, { SqlValue } from "sql.js";

import { CustomerDb } from "../customerRepository";
import { SqlDatabase } from "../schema";

/**
 * A real SQLite database in memory, shaped like expo-sqlite's, so tests can
 * run the actual SQL. (sql.js is SQLite compiled to WebAssembly: it needs no
 * native build, so it installs on every machine. It is for tests only; the
 * app itself uses expo-sqlite.)
 */
export interface TestDatabase extends SqlDatabase, CustomerDb {
  /** Run a statement that changes data. */
  run(sql: string, params?: SqlValue[]): void;
  /** Run a query and return every row as an object. */
  all<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): T[];
  /** Run a query and return the first row, or undefined. */
  one<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): T | undefined;
}

export async function createTestDatabase(): Promise<TestDatabase> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database();

  const all = <T>(sql: string, params: SqlValue[] = []): T[] => {
    const statement = raw.prepare(sql);
    try {
      statement.bind(params);
      const rows: T[] = [];
      while (statement.step()) {
        rows.push(statement.getAsObject() as T);
      }
      return rows;
    } finally {
      statement.free();
    }
  };

  return {
    run(sql, params = []) {
      raw.run(sql, params);
    },
    all,
    one<T>(sql: string, params: SqlValue[] = []) {
      return all<T>(sql, params)[0];
    },
    async execAsync(source) {
      raw.exec(source);
    },
    async getFirstAsync<T>(source: string, params: SqlValue[] = []) {
      return (all<T>(source, params)[0] as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SqlValue[] = []) {
      return all<T>(source, params);
    },
    async runAsync(source: string, params: SqlValue[] = []) {
      raw.run(source, params);
      return { changes: raw.getRowsModified() };
    },
    async withTransactionAsync(task) {
      raw.exec("BEGIN");
      try {
        await task();
        raw.exec("COMMIT");
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
