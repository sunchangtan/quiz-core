import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import type { SqlStatement, StorageInfo } from "./sqliteClient";

type WorkerRequest =
  | { id: number; type: "query"; sql: string; params?: unknown[] }
  | { id: number; type: "execute"; sql: string; params?: unknown[] }
  | { id: number; type: "batch"; statements: SqlStatement[] }
  | { id: number; type: "storageInfo" };

let db: any | null = null;
let storageInfo: StorageInfo | null = null;

async function ensureDb(): Promise<any> {
  if (db) return db;

  const sqlite3 = await sqlite3InitModule({
    print: () => undefined,
    printErr: () => undefined
  });
  const hasOpfs = Boolean(sqlite3.oo1?.OpfsDb);

  if (hasOpfs) {
    db = new sqlite3.oo1.OpfsDb("/quiz-core.sqlite3");
    storageInfo = {
      mode: "opfs",
      persistent: true,
      sqliteVersion: sqlite3.version.libVersion,
      message: "SQLite WASM is using OPFS persistence."
    };
    return db;
  }

  db = new sqlite3.oo1.DB("/quiz-core.sqlite3", "ct");
  storageInfo = {
    mode: "memory",
    persistent: false,
    sqliteVersion: sqlite3.version.libVersion,
    message: "OPFS is unavailable in this browser context; SQLite is transient."
  };
  return db;
}

function runQuery<T extends Record<string, unknown>>(
  database: any,
  sql: string,
  params: unknown[] = []
): T[] {
  const rows: T[] = [];
  database.exec({
    sql,
    bind: params,
    rowMode: "object",
    callback: (row: T) => rows.push({ ...row })
  });
  return rows;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  try {
    const database = await ensureDb();
    if (request.type === "query") {
      self.postMessage({ id: request.id, ok: true, result: runQuery(database, request.sql, request.params) });
      return;
    }
    if (request.type === "execute") {
      database.exec({ sql: request.sql, bind: request.params ?? [] });
      self.postMessage({ id: request.id, ok: true, result: null });
      return;
    }
    if (request.type === "batch") {
      database.exec("BEGIN");
      try {
        for (const statement of request.statements) {
          database.exec({ sql: statement.sql, bind: statement.params ?? [] });
        }
        database.exec("COMMIT");
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
      self.postMessage({ id: request.id, ok: true, result: null });
      return;
    }
    if (request.type === "storageInfo") {
      self.postMessage({ id: request.id, ok: true, result: storageInfo });
    }
  } catch (error) {
    self.postMessage({
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }
};
