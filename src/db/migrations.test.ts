import { describe, expect, it } from "vitest";
import { createNodeSqliteClient } from "./nodeSqliteClient";
import { initializeDatabase } from "./setup";

describe("initializeDatabase", () => {
  it("creates schema tables and records the current migration version", async () => {
    const client = await createNodeSqliteClient();
    await initializeDatabase(client);

    const tables = await client.query<{ name: string }>(
      "select name from sqlite_master where type = 'table' order by name"
    );
    expect(tables.map((table) => table.name)).toContain("questions");
    expect(tables.map((table) => table.name)).toContain("attempts");

    const migrations = await client.query<{ version: number }>(
      "select version from schema_migrations order by version"
    );
    expect(migrations.map((migration) => migration.version)).toEqual([1]);
  });
});
