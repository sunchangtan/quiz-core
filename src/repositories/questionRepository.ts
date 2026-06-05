import { resetSeedData as resetSeedDataInDb } from "../db/setup";
import type { SqliteClient } from "../db/sqliteClient";
import { scoreResponse } from "../question-types/scoring";
import { validateQuestionDraft } from "../question-types/validation";
import type {
  AnswerRecord,
  AssetRecord,
  AttemptRecord,
  PracticeQuestion,
  QuestionBankExport,
  QuestionDraftInput,
  QuestionFilters,
  QuestionPayload,
  QuestionRecord,
  QuestionStatus,
  QuestionType
} from "../types/question";
import { createLocalId } from "../utils/id";

type QuestionRow = {
  id: string;
  title: string;
  type: QuestionType;
  status: QuestionStatus;
  difficulty: QuestionRecord["difficulty"];
  description: string;
  instruction: string;
  created_at: string;
  updated_at: string;
  payload_json: string;
};

export interface QuestionRepository {
  listQuestions(filters: QuestionFilters): Promise<QuestionRecord[]>;
  getQuestion(id: string): Promise<QuestionRecord | null>;
  saveQuestion(input: QuestionDraftInput): Promise<string>;
  updateQuestionStatus(id: string, status: QuestionStatus): Promise<void>;
  deleteQuestion(id: string): Promise<void>;
  listPublishedPracticeQuestions(): Promise<PracticeQuestion[]>;
  getPracticeQuestion(id: string): Promise<PracticeQuestion | null>;
  submitAnswer(questionId: string, response: string[], timeSpentSeconds: number): Promise<ReturnTypeSubmit>;
  listAttempts(filters?: { onlyWrong?: boolean }): Promise<AttemptRecord[]>;
  getStats(): Promise<{ totalQuestions: number; publishedQuestions: number; attempts: number; accuracy: number }>;
  listAssets(filters?: { keyword?: string; type?: string }): Promise<AssetRecord[]>;
  addAsset(asset: Omit<AssetRecord, "id" | "createdAt" | "source"> & { source?: AssetRecord["source"] }): Promise<string>;
  deleteAsset(id: string): Promise<void>;
  exportQuestionBank(): Promise<QuestionBankExport>;
  importQuestionBank(data: QuestionBankExport): Promise<void>;
  clearAllData(): Promise<void>;
  resetSeedData(): Promise<void>;
}

type ReturnTypeSubmit = {
  attemptId: string;
  questionId: string;
  response: string[];
  correct: string[];
  explanation: string;
  isCorrect: boolean;
  score: number;
  submittedAt: string;
};

export function createQuestionRepository(client: SqliteClient): QuestionRepository {
  const listQuestions = async (filters: QuestionFilters): Promise<QuestionRecord[]> => {
    const rows = await client.query<QuestionRow>(`
      select q.*, p.payload_json
      from questions q
      join question_payloads p on p.question_id = q.id
      order by q.updated_at desc, q.id asc
    `);
    const questions = await Promise.all(rows.map(rowToQuestion));
    return questions.filter((question) => matchesFilters(question, filters));
  };

  const getQuestion = async (id: string): Promise<QuestionRecord | null> => {
    const rows = await client.query<QuestionRow>(
      `select q.*, p.payload_json
       from questions q
       join question_payloads p on p.question_id = q.id
       where q.id = ?`,
      [id]
    );
    return rows[0] ? rowToQuestion(rows[0]) : null;
  };

  const saveQuestion = async (input: QuestionDraftInput): Promise<string> => {
    const validation = validateQuestionDraft(input);
    if (!validation.valid) {
      throw new Error(validation.errors.join("；"));
    }
    const id = input.id || createLocalId("q");
    const previous = input.id ? await getQuestion(input.id) : null;
    const createdAt = previous?.createdAt ?? new Date().toISOString();
    const updatedAt = new Date().toISOString();
    await client.batch([
      {
        sql: `insert or replace into questions
          (id, title, type, status, difficulty, description, instruction, created_at, updated_at)
          values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          id,
          input.title,
          input.type,
          input.status,
          input.difficulty,
          input.description,
          input.instruction,
          createdAt,
          updatedAt
        ]
      },
      {
        sql: "insert or replace into question_payloads (question_id, payload_json) values (?, ?)",
        params: [id, JSON.stringify(input.payload)]
      },
      {
        sql: "insert or replace into answers (question_id, answer_mode, correct_json, explanation, score) values (?, ?, ?, ?, ?)",
        params: [id, input.answer.answerMode, JSON.stringify(input.answer.correct), input.answer.explanation, input.answer.score]
      },
      { sql: "delete from question_assets where question_id = ?", params: [id] },
      ...collectAssetIds(input.payload).map((assetId) => ({
        sql: "insert or ignore into question_assets (question_id, asset_id, role) values (?, ?, ?)",
        params: [id, assetId, "payload"]
      }))
    ]);
    await replaceTags(id, input.tags, input.knowledgePoints);
    return id;
  };

  const updateQuestionStatus = async (id: string, status: QuestionStatus): Promise<void> => {
    await client.execute("update questions set status = ?, updated_at = ? where id = ?", [
      status,
      new Date().toISOString(),
      id
    ]);
  };

  const deleteQuestion = async (id: string): Promise<void> => {
    await client.batch([
      { sql: "delete from question_assets where question_id = ?", params: [id] },
      { sql: "delete from question_tags where question_id = ?", params: [id] },
      { sql: "delete from question_knowledge_points where question_id = ?", params: [id] },
      { sql: "delete from answers where question_id = ?", params: [id] },
      { sql: "delete from question_payloads where question_id = ?", params: [id] },
      { sql: "delete from questions where id = ?", params: [id] }
    ]);
  };

  const listPublishedPracticeQuestions = async (): Promise<PracticeQuestion[]> => {
    const questions = await listQuestions({ status: "published" });
    return Promise.all(questions.map(toPracticeQuestion));
  };

  const getPracticeQuestion = async (id: string): Promise<PracticeQuestion | null> => {
    const question = await getQuestion(id);
    if (!question || question.status !== "published") return null;
    return toPracticeQuestion(question);
  };

  const submitAnswer = async (
    questionId: string,
    response: string[],
    timeSpentSeconds: number
  ): Promise<ReturnTypeSubmit> => {
    const question = await getQuestion(questionId);
    if (!question || question.status !== "published") {
      throw new Error("题目不存在或未发布");
    }
    const answer = await getAnswer(questionId);
    if (!answer) {
      throw new Error("题目答案缺失");
    }
    const validOptionKeys = getOptionKeys(question.payload);
    const scored = scoreResponse({
      answerMode: answer.answerMode,
      validOptionKeys,
      correct: answer.correct,
      response,
      score: answer.score
    });
    const submittedAt = new Date().toISOString();
    const attemptId = createLocalId("attempt");
    await client.execute(
      `insert into attempts
       (id, question_id, question_title, response_json, is_correct, score, time_spent_seconds, submitted_at)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        attemptId,
        question.id,
        question.title,
        JSON.stringify(response),
        scored.isCorrect ? 1 : 0,
        scored.score,
        Math.max(0, Math.round(timeSpentSeconds)),
        submittedAt
      ]
    );
    return {
      attemptId,
      questionId,
      response,
      correct: answer.correct,
      explanation: answer.explanation,
      isCorrect: scored.isCorrect,
      score: scored.score,
      submittedAt
    };
  };

  const listAttempts = async (filters: { onlyWrong?: boolean } = {}): Promise<AttemptRecord[]> => {
    const rows = await client.query<{
      id: string;
      question_id: string;
      question_title: string;
      response_json: string;
      is_correct: number;
      score: number;
      time_spent_seconds: number;
      submitted_at: string;
    }>(
      `select * from attempts ${filters.onlyWrong ? "where is_correct = 0" : ""} order by submitted_at desc`
    );
    return rows.map((row) => ({
      id: row.id,
      questionId: row.question_id,
      questionTitle: row.question_title,
      response: JSON.parse(row.response_json) as string[],
      isCorrect: Boolean(row.is_correct),
      score: Number(row.score),
      timeSpentSeconds: Number(row.time_spent_seconds),
      submittedAt: row.submitted_at
    }));
  };

  const getStats = async () => {
    const [questions, published, attempts, correct] = await Promise.all([
      client.query<{ count: number }>("select count(*) as count from questions"),
      client.query<{ count: number }>("select count(*) as count from questions where status = 'published'"),
      client.query<{ count: number }>("select count(*) as count from attempts"),
      client.query<{ count: number }>("select count(*) as count from attempts where is_correct = 1")
    ]);
    const attemptCount = Number(attempts[0]?.count ?? 0);
    return {
      totalQuestions: Number(questions[0]?.count ?? 0),
      publishedQuestions: Number(published[0]?.count ?? 0),
      attempts: attemptCount,
      accuracy: attemptCount === 0 ? 0 : Number(correct[0]?.count ?? 0) / attemptCount
    };
  };

  const listAssets = async (filters: { keyword?: string; type?: string } = {}): Promise<AssetRecord[]> => {
    const rows = await client.query<{
      id: string;
      file_name: string;
      type: AssetRecord["type"];
      url: string;
      alt: string;
      width: number | null;
      height: number | null;
      local_data_url: string | null;
      source: AssetRecord["source"];
      created_at: string;
    }>("select * from assets order by source asc, file_name asc");
    const keyword = filters.keyword?.trim().toLowerCase();
    return rows
      .map((row) => ({
        id: row.id,
        fileName: row.file_name,
        type: row.type,
        url: row.url,
        alt: row.alt,
        width: row.width,
        height: row.height,
        localDataUrl: row.local_data_url,
        source: row.source,
        createdAt: row.created_at
      }))
      .filter((asset) => {
        if (filters.type && filters.type !== "all" && asset.type !== filters.type) return false;
        if (!keyword) return true;
        return asset.fileName.toLowerCase().includes(keyword) || asset.alt.toLowerCase().includes(keyword);
      });
  };

  const addAsset = async (
    asset: Omit<AssetRecord, "id" | "createdAt" | "source"> & { source?: AssetRecord["source"] }
  ): Promise<string> => {
    const id = createLocalId("asset");
    await client.execute(
      `insert into assets
       (id, file_name, type, url, alt, width, height, local_data_url, source, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        asset.fileName,
        asset.type,
        asset.url,
        asset.alt,
        asset.width ?? null,
        asset.height ?? null,
        asset.localDataUrl ?? null,
        asset.source ?? "user",
        new Date().toISOString()
      ]
    );
    return id;
  };

  const deleteAsset = async (id: string): Promise<void> => {
    const references = await client.query<{ title: string }>(
      `select q.title from question_assets qa join questions q on q.id = qa.question_id where qa.asset_id = ?`,
      [id]
    );
    if (references.length > 0) {
      throw new Error(`素材仍被题目引用：${references.map((row) => row.title).join("、")}`);
    }
    await client.execute("delete from assets where id = ?", [id]);
  };

  const exportQuestionBank = async (): Promise<QuestionBankExport> => ({
    exportedAt: new Date().toISOString(),
    questions: await listQuestions({}),
    answers: await listAnswers(),
    assets: await listAssets(),
    attempts: await listAttempts()
  });

  const importQuestionBank = async (data: QuestionBankExport): Promise<void> => {
    const errors = validateQuestionBankExport(data);
    if (errors.length > 0) {
      throw new Error(errors.join("；"));
    }
    await clearAllData();
    for (const asset of data.assets) {
      await client.execute(
        `insert or replace into assets
         (id, file_name, type, url, alt, width, height, local_data_url, source, created_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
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
      );
    }
    for (const question of data.questions) {
      const answer = data.answers.find((item) => item.questionId === question.id);
      if (!answer) throw new Error(`题目 ${question.title} 缺少答案`);
      await saveQuestion({
        ...question,
        answer: {
          answerMode: answer.answerMode,
          correct: answer.correct,
          explanation: answer.explanation,
          score: answer.score
        }
      });
    }
    for (const attempt of data.attempts ?? []) {
      await client.execute(
        `insert or replace into attempts
         (id, question_id, question_title, response_json, is_correct, score, time_spent_seconds, submitted_at)
         values (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          attempt.id,
          attempt.questionId,
          attempt.questionTitle,
          JSON.stringify(attempt.response),
          attempt.isCorrect ? 1 : 0,
          attempt.score,
          attempt.timeSpentSeconds,
          attempt.submittedAt
        ]
      );
    }
  };

  const clearAllData = async (): Promise<void> => {
    await client.batch(clearAllStatements());
  };

  const resetSeedData = async () => resetSeedDataInDb(client);

  const rowToQuestion = async (row: QuestionRow): Promise<QuestionRecord> => ({
    id: row.id,
    title: row.title,
    type: row.type,
    status: row.status,
    difficulty: row.difficulty,
    description: row.description,
    instruction: row.instruction,
    tags: await getTags(row.id),
    knowledgePoints: await getKnowledgePoints(row.id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    payload: JSON.parse(row.payload_json) as QuestionPayload
  });

  const getTags = async (questionId: string): Promise<string[]> => {
    const rows = await client.query<{ name: string }>(
      `select t.name from question_tags qt join tags t on t.id = qt.tag_id where qt.question_id = ? order by t.name`,
      [questionId]
    );
    return rows.map((row) => row.name);
  };

  const getKnowledgePoints = async (questionId: string): Promise<string[]> => {
    const rows = await client.query<{ name: string }>(
      `select kp.name from question_knowledge_points qkp
       join knowledge_points kp on kp.id = qkp.knowledge_point_id
       where qkp.question_id = ? order by kp.name`,
      [questionId]
    );
    return rows.map((row) => row.name);
  };

  const getAnswer = async (questionId: string): Promise<AnswerRecord | null> => {
    const rows = await client.query<{
      question_id: string;
      answer_mode: AnswerRecord["answerMode"];
      correct_json: string;
      explanation: string;
      score: number;
    }>("select * from answers where question_id = ?", [questionId]);
    const row = rows[0];
    if (!row) return null;
    return {
      questionId: row.question_id,
      answerMode: row.answer_mode,
      correct: JSON.parse(row.correct_json) as string[],
      explanation: row.explanation,
      score: Number(row.score)
    };
  };

  const listAnswers = async (): Promise<AnswerRecord[]> => {
    const rows = await client.query<{
      question_id: string;
      answer_mode: AnswerRecord["answerMode"];
      correct_json: string;
      explanation: string;
      score: number;
    }>("select * from answers order by question_id");
    return rows.map((row) => ({
      questionId: row.question_id,
      answerMode: row.answer_mode,
      correct: JSON.parse(row.correct_json) as string[],
      explanation: row.explanation,
      score: Number(row.score)
    }));
  };

  const toPracticeQuestion = async (question: QuestionRecord): Promise<PracticeQuestion> => {
    const assetIds = collectAssetIds(question.payload);
    const allAssets = await listAssets();
    const assetSet = new Set(assetIds);
    return {
      ...question,
      assets: allAssets.filter((asset) => assetSet.has(asset.id))
    };
  };

  const replaceTags = async (questionId: string, tags: string[], knowledgePoints: string[]): Promise<void> => {
    const statements = [
      { sql: "delete from question_tags where question_id = ?", params: [questionId] },
      { sql: "delete from question_knowledge_points where question_id = ?", params: [questionId] },
      ...tags.map((tag) => ({ sql: "insert or ignore into tags (id, name) values (?, ?)", params: [`tag_${tag}`, tag] })),
      ...tags.map((tag) => ({ sql: "insert or ignore into question_tags (question_id, tag_id) values (?, ?)", params: [questionId, `tag_${tag}`] })),
      ...knowledgePoints.map((point) => ({
        sql: "insert or ignore into knowledge_points (id, name) values (?, ?)",
        params: [`kp_${point}`, point]
      })),
      ...knowledgePoints.map((point) => ({
        sql: "insert or ignore into question_knowledge_points (question_id, knowledge_point_id) values (?, ?)",
        params: [questionId, `kp_${point}`]
      }))
    ];
    await client.batch(statements);
  };

  return {
    listQuestions,
    getQuestion,
    saveQuestion,
    updateQuestionStatus,
    deleteQuestion,
    listPublishedPracticeQuestions,
    getPracticeQuestion,
    submitAnswer,
    listAttempts,
    getStats,
    listAssets,
    addAsset,
    deleteAsset,
    exportQuestionBank,
    importQuestionBank,
    clearAllData,
    resetSeedData
  };
}

function clearAllStatements() {
  return [
    { sql: "delete from attempts" },
    { sql: "delete from question_assets" },
    { sql: "delete from question_tags" },
    { sql: "delete from question_knowledge_points" },
    { sql: "delete from answers" },
    { sql: "delete from question_payloads" },
    { sql: "delete from questions" },
    { sql: "delete from assets" },
    { sql: "delete from tags" },
    { sql: "delete from knowledge_points" }
  ];
}

function validateQuestionBankExport(data: QuestionBankExport): string[] {
  const errors: string[] = [];
  if (!Array.isArray(data.questions) || !Array.isArray(data.answers) || !Array.isArray(data.assets)) {
    return ["导入文件结构不合法"];
  }
  if (data.attempts && !Array.isArray(data.attempts)) {
    errors.push("导入文件作答记录结构不合法");
  }

  const assetIds = new Set(data.assets.map((asset) => asset.id));
  const answerByQuestion = new Map(data.answers.map((answer) => [answer.questionId, answer]));
  for (const question of data.questions) {
    const answer = answerByQuestion.get(question.id);
    if (!answer) {
      errors.push(`题目 ${question.title} 缺少答案`);
      continue;
    }
    const validation = validateQuestionDraft({
      ...question,
      answer: {
        answerMode: answer.answerMode,
        correct: answer.correct,
        explanation: answer.explanation,
        score: answer.score
      }
    });
    if (!validation.valid) {
      errors.push(`题目 ${question.title}：${validation.errors.join("，")}`);
    }
    for (const assetId of collectAssetIds(question.payload)) {
      if (!assetIds.has(assetId)) {
        errors.push(`题目 ${question.title} 引用了不存在的素材 ${assetId}`);
      }
    }
  }
  return errors;
}

function matchesFilters(question: QuestionRecord, filters: QuestionFilters): boolean {
  if (filters.type && filters.type !== "all" && question.type !== filters.type) return false;
  if (filters.status && filters.status !== "all" && question.status !== filters.status) return false;
  if (filters.difficulty && filters.difficulty !== "all" && question.difficulty !== filters.difficulty) return false;
  if (filters.tag && !question.tags.includes(filters.tag)) return false;
  const keyword = filters.keyword?.trim().toLowerCase();
  if (!keyword) return true;
  return (
    question.title.toLowerCase().includes(keyword) ||
    question.description.toLowerCase().includes(keyword) ||
    question.tags.some((tag) => tag.toLowerCase().includes(keyword))
  );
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

function getOptionKeys(payload: QuestionPayload): string[] {
  if (payload.type === "choice") return payload.options.map((option) => option.key);
  return payload.options.map((option) => option.key);
}
