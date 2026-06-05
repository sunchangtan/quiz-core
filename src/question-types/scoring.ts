import type { ScoreRequest, ScoreResult } from "../types/question";

export function scoreResponse(request: ScoreRequest): ScoreResult {
  const response = normalizeKeys(request.response);
  const correct = normalizeKeys(request.correct);
  const valid = new Set(request.validOptionKeys);

  for (const key of response) {
    if (!valid.has(key)) {
      throw new Error(`非法选项：${key}`);
    }
  }
  if (request.answerMode === "single" && response.length !== 1) {
    return { isCorrect: false, score: 0 };
  }
  const isCorrect =
    response.length === correct.length && response.every((key, index) => key === correct[index]);
  return { isCorrect, score: isCorrect ? request.score : 0 };
}

function normalizeKeys(keys: string[]): string[] {
  return [...new Set(keys.map((key) => key.trim().toUpperCase()).filter(Boolean))].sort();
}
