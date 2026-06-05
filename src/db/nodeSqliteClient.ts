import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import type { SqlStatement, SqliteClient, StorageInfo } from "./sqliteClient";

export async function createNodeSqliteClient(): Promise<SqliteClient> {
  const sqlite3 = await sqlite3InitModule({
    print: () => undefined,
    printErr: () => undefined
  });
  const db = new sqlite3.oo1.DB(":memory:", "c");

  const query = async <T extends Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T[]> => {
    const rows: T[] = [];
    db.exec({
      sql,
      bind: params,
      rowMode: "object",
      callback: (row: T) => rows.push({ ...row })
    });
    return rows;
  };

  const execute = async (sql: string, params: unknown[] = []): Promise<void> => {
    db.exec({ sql, bind: params });
  };

  const batch = async (statements: SqlStatement[]): Promise<void> => {
    db.exec("BEGIN");
    try {
      for (const statement of statements) {
        db.exec({ sql: statement.sql, bind: statement.params ?? [] });
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  };

  const getStorageInfo = async (): Promise<StorageInfo> => ({
    mode: "memory",
    persistent: false,
    sqliteVersion: sqlite3.version.libVersion,
    message: "Node test database uses in-memory SQLite."
  });

  return { query, execute, batch, getStorageInfo };
}
