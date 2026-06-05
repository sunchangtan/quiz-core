import type { SqlStatement, SqliteClient, StorageInfo } from "./sqliteClient";

type WorkerResponse<T> =
  | { id: number; ok: true; result: T }
  | { id: number; ok: false; error: string };

export function createBrowserSqliteClient(): SqliteClient {
  const worker = new Worker(new URL("./sqliteWorker.ts", import.meta.url), { type: "module" });
  let nextId = 1;
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();

  worker.onmessage = (event: MessageEvent<WorkerResponse<unknown>>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);
    if (event.data.ok) {
      request.resolve(event.data.result);
    } else {
      request.reject(new Error(event.data.error));
    }
  };

  const call = async <T>(message: Omit<Parameters<typeof worker.postMessage>[0], "id">): Promise<T> => {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      worker.postMessage({ id, ...message });
    });
  };

  return {
    query: <T extends Record<string, unknown>>(sql: string, params: unknown[] = []) =>
      call<T[]>({ type: "query", sql, params }),
    execute: (sql: string, params: unknown[] = []) => call<void>({ type: "execute", sql, params }),
    batch: (statements: SqlStatement[]) => call<void>({ type: "batch", statements }),
    getStorageInfo: () => call<StorageInfo>({ type: "storageInfo" })
  };
}
