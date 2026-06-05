import type { QuestionPayload } from "../types/question";
import { seedAssets, seedQuestions } from "./seed";
import { migrations } from "./migrations";
import type { SqlStatement, SqliteClient } from "./sqliteClient";

export async function runMigrations(client: SqliteClient): Promise<void> {
  await client.execute(`create table if not exists schema_migrations (
    version integer primary key,
    applied_at text not null
  )`);
  const applied = await client.query<{ version: number }>("select version from schema_migrations");
  const appliedVersions = new Set(applied.map((migration) => Number(migration.version)));

  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) continue;
    await client.batch([
      ...migration.statements,
      {
        sql: "insert into schema_migrations (version, applied_at) values (?, ?)",
        params: [migration.version, new Date().toISOString()]
      }
    ]);
  }
}

export async function initializeDatabase(client: SqliteClient): Promise<void> {
  await runMigrations(client);
  await seedIfEmpty(client);
}

export async function seedIfEmpty(client: SqliteClient): Promise<void> {
  const rows = await client.query<{ count: number }>("select count(*) as count from questions");
  if (Number(rows[0]?.count ?? 0) > 0) return;
  await insertSeedData(client);
}

export async function resetSeedData(client: SqliteClient): Promise<void> {
  const statements: SqlStatement[] = [
    { sql: "delete from attempts where question_id in (?, ?)", params: ["q_1", "q_2"] },
    { sql: "delete from question_assets where question_id in (?, ?)", params: ["q_1", "q_2"] },
    { sql: "delete from question_tags where question_id in (?, ?)", params: ["q_1", "q_2"] },
    { sql: "delete from question_knowledge_points where question_id in (?, ?)", params: ["q_1", "q_2"] },
    { sql: "delete from answers where question_id in (?, ?)", params: ["q_1", "q_2"] },
    { sql: "delete from question_payloads where question_id in (?, ?)", params: ["q_1", "q_2"] },
    { sql: "delete from questions where id in (?, ?)", params: ["q_1", "q_2"] },
    { sql: "delete from assets where source = ?", params: ["seed"] }
  ];
  await client.batch(statements);
  await insertSeedData(client);
}

async function insertSeedData(client: SqliteClient): Promise<void> {
  const statements: SqlStatement[] = [];
  for (const asset of seedAssets) {
    statements.push({
      sql: `insert or replace into assets
        (id, file_name, type, url, alt, width, height, local_data_url, source, created_at)
        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        asset.id,
        asset.fileName,
        asset.type,
        asset.url,
        asset.alt,
        asset.width ?? null,
        asset.height ?? null,
        asset.localDataUrl ?? null,
        asset.source,
        asset.createdAt
      ]
    });
  }

  for (const question of seedQuestions) {
    const timestamp = new Date().toISOString();
    statements.push({
      sql: `insert or replace into questions
        (id, title, type, status, difficulty, description, instruction, created_at, updated_at)
        values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        question.id,
        question.title,
        question.type,
        question.status,
        question.difficulty,
        question.description,
        question.instruction,
        timestamp,
        timestamp
      ]
    });
    statements.push({
      sql: "insert or replace into question_payloads (question_id, payload_json) values (?, ?)",
      params: [question.id, JSON.stringify(question.payload)]
    });
    statements.push({
      sql: "insert or replace into answers (question_id, answer_mode, correct_json, explanation, score) values (?, ?, ?, ?, ?)",
      params: [
        question.id,
        question.answer.answerMode,
        JSON.stringify(question.answer.correct),
        question.answer.explanation,
        question.answer.score
      ]
    });
    for (const tag of question.tags) {
      const tagId = `tag_${tag}`;
      statements.push({ sql: "insert or ignore into tags (id, name) values (?, ?)", params: [tagId, tag] });
      statements.push({ sql: "insert or ignore into question_tags (question_id, tag_id) values (?, ?)", params: [question.id, tagId] });
    }
    for (const point of question.knowledgePoints) {
      const pointId = `kp_${point}`;
      statements.push({ sql: "insert or ignore into knowledge_points (id, name) values (?, ?)", params: [pointId, point] });
      statements.push({ sql: "insert or ignore into question_knowledge_points (question_id, knowledge_point_id) values (?, ?)", params: [question.id, pointId] });
    }
    const payloadAssets = collectAssetIds(question.payload);
    for (const assetId of payloadAssets) {
      statements.push({
        sql: "insert or ignore into question_assets (question_id, asset_id, role) values (?, ?, ?)",
        params: [question.id, assetId, "payload"]
      });
    }
  }
  await client.batch(statements);
}

function collectAssetIds(payload: QuestionPayload): string[] {
  const assets = new Set<string>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      if (typeof record.assetId === "string") assets.add(record.assetId);
      if (typeof record.overallAssetId === "string") assets.add(record.overallAssetId);
      Object.values(record).forEach(visit);
    }
  };
  visit(payload);
  return [...assets];
}
