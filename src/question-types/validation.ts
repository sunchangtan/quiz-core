import type { QuestionDraftInput, QuestionPayload } from "../types/question";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateQuestionDraft(question: QuestionDraftInput): ValidationResult {
  const errors: string[] = [];
  if (!question.title.trim()) errors.push("题目标题不能为空");
  if (!question.description.trim()) errors.push("题目描述不能为空");
  if (question.answer.correct.length === 0) errors.push("答案缺失");
  errors.push(...validatePayload(question.payload, question.answer.correct));
  if (!question.answer.explanation.trim()) errors.push("解析不能为空");
  return { valid: errors.length === 0, errors };
}

export function validatePayload(payload: QuestionPayload, correct: string[]): string[] {
  const errors: string[] = [];
  if (payload.type === "choice") {
    if (payload.options.length < 2) errors.push("选择题至少需要两个选项");
    const keys = payload.options.map((option) => option.key);
    if (payload.options.some((option) => !option.text.trim())) errors.push("选择题选项文本不能为空");
    for (const key of correct) {
      if (!keys.includes(key)) errors.push(`答案 ${key} 不在选项中`);
    }
    return errors;
  }
  if (payload.type === "graphic_pattern") {
    if (payload.stem.layout.rows < 1 || payload.stem.layout.cols < 1) errors.push("图形题题干布局无效");
    if (payload.options.length === 0) errors.push("图形题选项不能为空");
    const keys = payload.options.map((option) => option.key);
    for (const option of payload.options) {
      if (!option.assetId) errors.push(`图形选项 ${option.key} 缺少素材`);
    }
    for (const key of correct) {
      if (!keys.includes(key)) errors.push(`答案 ${key} 不在选项中`);
    }
  }
  return errors;
}
