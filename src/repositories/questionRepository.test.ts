import { describe, expect, it } from "vitest";
import { createNodeSqliteClient } from "../db/nodeSqliteClient";
import { initializeDatabase } from "../db/setup";
import { createQuestionRepository } from "./questionRepository";

describe("questionRepository", () => {
  it("seeds the two graphic-pattern questions and hides answers in practice DTOs", async () => {
    const client = await createNodeSqliteClient();
    await initializeDatabase(client);
    const repository = createQuestionRepository(client);

    const questions = await repository.listQuestions({});
    expect(questions.map((question) => question.id).sort()).toEqual(["q_1", "q_2"]);

    const practiceQuestions = await repository.listPublishedPracticeQuestions();
    expect(practiceQuestions).toHaveLength(2);
    expect(JSON.stringify(practiceQuestions)).not.toContain("correct");
    expect(JSON.stringify(practiceQuestions)).not.toContain("explanation");
  });

  it("records attempts and exposes wrong answers through the attempts query", async () => {
    const client = await createNodeSqliteClient();
    await initializeDatabase(client);
    const repository = createQuestionRepository(client);

    const result = await repository.submitAnswer("q_1", ["A"], 12);
    expect(result.isCorrect).toBe(false);
    expect(result.correct).toEqual(["D"]);

    const attempts = await repository.listAttempts({ onlyWrong: true });
    expect(attempts).toHaveLength(1);
    expect(attempts[0]?.questionId).toBe("q_1");
    expect(attempts[0]?.response).toEqual(["A"]);
  });

  it("exports, imports, and protects referenced assets", async () => {
    const sourceClient = await createNodeSqliteClient();
    await initializeDatabase(sourceClient);
    const source = createQuestionRepository(sourceClient);

    await expect(source.deleteAsset("asset_q1_option_d")).rejects.toThrow(/素材仍被题目引用/);
    const exported = await source.exportQuestionBank();

    const targetClient = await createNodeSqliteClient();
    await initializeDatabase(targetClient);
    const target = createQuestionRepository(targetClient);
    await target.importQuestionBank(exported);

    const questions = await target.listQuestions({});
    const practiceQuestions = await target.listPublishedPracticeQuestions();
    expect(questions).toHaveLength(2);
    expect(practiceQuestions.map((question) => question.id).sort()).toEqual(["q_1", "q_2"]);
  });

  it("saves edited questions, imports user assets, records wrong answers, and restores from backup", async () => {
    const client = await createNodeSqliteClient();
    await initializeDatabase(client);
    const repository = createQuestionRepository(client);

    const assetId = await repository.addAsset({
      fileName: "local-option.svg",
      type: "svg",
      url: "data:image/svg+xml;base64,PHN2Zy8+",
      localDataUrl: "data:image/svg+xml;base64,PHN2Zy8+",
      alt: "本地导入素材",
      width: 32,
      height: 32
    });
    const importedAssets = await repository.listAssets({ keyword: "local-option" });
    expect(importedAssets).toHaveLength(1);
    expect(importedAssets[0]?.id).toBe(assetId);
    expect(importedAssets[0]?.source).toBe("user");

    const questionId = await repository.saveQuestion({
      title: "本地编辑选择题",
      type: "choice",
      status: "published",
      difficulty: "easy",
      description: "用于验证题目编辑和导入导出。",
      instruction: "请选择正确选项。",
      tags: ["本地编辑"],
      knowledgePoints: ["数据恢复"],
      payload: {
        type: "choice",
        answerMode: "single",
        options: [
          { key: "A", text: "错误项" },
          { key: "B", text: "正确项" }
        ]
      },
      answer: {
        answerMode: "single",
        correct: ["B"],
        explanation: "B 为正确项。",
        score: 1
      }
    });
    await repository.submitAnswer(questionId, ["A"], 3);
    const wrongAttempts = await repository.listAttempts({ onlyWrong: true });
    expect(wrongAttempts.some((attempt) => attempt.questionId === questionId && attempt.score === 0)).toBe(true);

    const exported = await repository.exportQuestionBank();
    await repository.clearAllData();
    expect(await repository.listQuestions({})).toHaveLength(0);
    expect(await repository.listAssets({})).toHaveLength(0);

    await repository.importQuestionBank(exported);
    expect(await repository.getQuestion(questionId)).not.toBeNull();
    expect((await repository.listAssets({ keyword: "local-option" }))[0]?.source).toBe("user");
    expect((await repository.listAttempts({ onlyWrong: true })).some((attempt) => attempt.questionId === questionId)).toBe(true);
  });

  it("generates local ids when crypto.randomUUID is unavailable", async () => {
    const cryptoObject = globalThis.crypto as unknown as { randomUUID?: Crypto["randomUUID"] };
    const hadOwnRandomUuid = Object.prototype.hasOwnProperty.call(cryptoObject, "randomUUID");
    const originalRandomUuid = cryptoObject.randomUUID;
    Object.defineProperty(cryptoObject, "randomUUID", {
      configurable: true,
      writable: true,
      value: undefined
    });

    try {
      const client = await createNodeSqliteClient();
      await initializeDatabase(client);
      const repository = createQuestionRepository(client);

      const assetId = await repository.addAsset({
        fileName: "fallback.svg",
        type: "svg",
        url: "data:image/svg+xml;base64,PHN2Zy8+",
        localDataUrl: "data:image/svg+xml;base64,PHN2Zy8+",
        alt: "fallback asset",
        width: 16,
        height: 16
      });
      const questionId = await repository.saveQuestion({
        title: "fallback id question",
        type: "choice",
        status: "published",
        difficulty: "easy",
        description: "Verifies ID generation without randomUUID.",
        instruction: "Choose B.",
        tags: [],
        knowledgePoints: [],
        payload: {
          type: "choice",
          answerMode: "single",
          options: [
            { key: "A", text: "Wrong" },
            { key: "B", text: "Right" }
          ]
        },
        answer: {
          answerMode: "single",
          correct: ["B"],
          explanation: "B is right.",
          score: 1
        }
      });
      const result = await repository.submitAnswer(questionId, ["B"], 1);

      expect(assetId).toMatch(/^asset_/);
      expect(questionId).toMatch(/^q_/);
      expect(result.attemptId).toMatch(/^attempt_/);
      expect(result.isCorrect).toBe(true);
    } finally {
      if (hadOwnRandomUuid) {
        Object.defineProperty(cryptoObject, "randomUUID", {
          configurable: true,
          writable: true,
          value: originalRandomUuid
        });
      } else {
        delete cryptoObject.randomUUID;
      }
    }
  });
});
