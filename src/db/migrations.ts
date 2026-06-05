import type { SqlStatement } from "./sqliteClient";

export interface Migration {
  version: number;
  statements: SqlStatement[];
}

export const migrations: Migration[] = [
  {
    version: 1,
    statements: [
      {
        sql: `create table if not exists schema_migrations (
          version integer primary key,
          applied_at text not null
        )`
      },
      {
        sql: `create table if not exists questions (
          id text primary key,
          title text not null,
          type text not null,
          status text not null,
          difficulty text not null,
          description text not null,
          instruction text not null,
          created_at text not null,
          updated_at text not null
        )`
      },
      {
        sql: `create table if not exists question_payloads (
          question_id text primary key references questions(id) on delete cascade,
          payload_json text not null
        )`
      },
      {
        sql: `create table if not exists answers (
          question_id text primary key references questions(id) on delete cascade,
          answer_mode text not null,
          correct_json text not null,
          explanation text not null,
          score real not null
        )`
      },
      {
        sql: `create table if not exists assets (
          id text primary key,
          file_name text not null,
          type text not null,
          url text not null,
          alt text not null,
          width integer,
          height integer,
          local_data_url text,
          source text not null,
          created_at text not null
        )`
      },
      {
        sql: `create table if not exists question_assets (
          question_id text not null references questions(id) on delete cascade,
          asset_id text not null references assets(id),
          role text not null,
          primary key (question_id, asset_id, role)
        )`
      },
      {
        sql: `create table if not exists tags (
          id text primary key,
          name text not null unique
        )`
      },
      {
        sql: `create table if not exists question_tags (
          question_id text not null references questions(id) on delete cascade,
          tag_id text not null references tags(id),
          primary key (question_id, tag_id)
        )`
      },
      {
        sql: `create table if not exists knowledge_points (
          id text primary key,
          name text not null unique
        )`
      },
      {
        sql: `create table if not exists question_knowledge_points (
          question_id text not null references questions(id) on delete cascade,
          knowledge_point_id text not null references knowledge_points(id),
          primary key (question_id, knowledge_point_id)
        )`
      },
      {
        sql: `create table if not exists attempts (
          id text primary key,
          question_id text not null,
          question_title text not null,
          response_json text not null,
          is_correct integer not null,
          score real not null,
          time_spent_seconds integer not null,
          submitted_at text not null
        )`
      },
      { sql: "create index if not exists idx_questions_status on questions(status)" },
      { sql: "create index if not exists idx_questions_type on questions(type)" },
      { sql: "create index if not exists idx_attempts_question on attempts(question_id)" }
    ]
  }
];
