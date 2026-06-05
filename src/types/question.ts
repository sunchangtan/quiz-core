export type QuestionType = "choice" | "graphic_pattern";
export type QuestionStatus = "draft" | "published" | "archived";
export type AnswerMode = "single" | "multiple";

export interface BaseQuestion {
  id: string;
  title: string;
  type: QuestionType;
  status: QuestionStatus;
  difficulty: "easy" | "medium" | "hard";
  description: string;
  instruction: string;
  tags: string[];
  knowledgePoints: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChoiceOption {
  key: string;
  text: string;
}

export interface ChoicePayload {
  type: "choice";
  answerMode: AnswerMode;
  options: ChoiceOption[];
}

export interface GraphicPatternOption {
  key: string;
  assetId: string;
}

export interface GraphicPatternCell {
  row: number;
  col: number;
  assetId: string;
  type?: "figure" | "gap";
}

export interface GraphicPatternPayload {
  type: "graphic_pattern";
  answerMode: "single";
  stem: {
    layout: {
      type: "grid";
      rows: number;
      cols: number;
    };
    cells: GraphicPatternCell[];
    overallAssetId?: string;
  };
  options: GraphicPatternOption[];
}

export type QuestionPayload = ChoicePayload | GraphicPatternPayload;

export interface QuestionRecord extends BaseQuestion {
  payload: QuestionPayload;
}

export interface AssetRecord {
  id: string;
  fileName: string;
  type: "svg" | "png" | "jpg" | "jpeg";
  url: string;
  alt: string;
  width?: number | null;
  height?: number | null;
  localDataUrl?: string | null;
  source: "seed" | "user";
  createdAt: string;
}

export interface AnswerRecord {
  questionId: string;
  answerMode: AnswerMode;
  correct: string[];
  explanation: string;
  score: number;
}

export interface PracticeQuestion extends BaseQuestion {
  payload: QuestionPayload;
  assets: AssetRecord[];
}

export interface ScoreRequest {
  answerMode: AnswerMode;
  validOptionKeys: string[];
  correct: string[];
  response: string[];
  score: number;
}

export interface ScoreResult {
  isCorrect: boolean;
  score: number;
}

export interface SubmitResult extends ScoreResult {
  attemptId: string;
  questionId: string;
  response: string[];
  correct: string[];
  explanation: string;
  submittedAt: string;
}

export interface AttemptRecord {
  id: string;
  questionId: string;
  questionTitle: string;
  response: string[];
  isCorrect: boolean;
  score: number;
  timeSpentSeconds: number;
  submittedAt: string;
}

export interface QuestionFilters {
  type?: QuestionType | "all";
  status?: QuestionStatus | "all";
  difficulty?: BaseQuestion["difficulty"] | "all";
  keyword?: string;
  tag?: string;
}

export interface QuestionDraftInput {
  id?: string;
  title: string;
  type: QuestionType;
  status: QuestionStatus;
  difficulty: BaseQuestion["difficulty"];
  description: string;
  instruction: string;
  tags: string[];
  knowledgePoints: string[];
  payload: QuestionPayload;
  answer: Omit<AnswerRecord, "questionId">;
}

export interface QuestionBankExport {
  exportedAt: string;
  questions: QuestionRecord[];
  answers: AnswerRecord[];
  assets: AssetRecord[];
  attempts: AttemptRecord[];
}
