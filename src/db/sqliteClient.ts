export interface SqlStatement {
  sql: string;
  params?: unknown[];
}

export interface StorageInfo {
  mode: "opfs" | "memory";
  persistent: boolean;
  sqliteVersion?: string;
  message: string;
}

export interface SqliteClient {
  query<T extends Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<void>;
  batch(statements: SqlStatement[]): Promise<void>;
  getStorageInfo(): Promise<StorageInfo>;
}

export function assertOne<T>(rows: T[], message: string): T {
  if (rows.length === 0) {
    throw new Error(message);
  }
  return rows[0] as T;
}
