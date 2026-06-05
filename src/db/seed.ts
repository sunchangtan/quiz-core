import type { AssetRecord, QuestionDraftInput } from "../types/question";

const now = "2026-06-05T00:00:00.000+08:00";

const q1Descriptions: Record<string, string> = {
  "stem-overall.svg": "题干组合图整体：2×2 方格内依次呈现三个半边填充圆形和一个问号空缺。",
  "stem-01-top-left.svg": "题干小图 1：圆形竖向二等分，左半部分为深棕色实心填充。",
  "stem-02-top-right.svg": "题干小图 2：圆形横向二等分，上半部分为深棕色实心填充。",
  "stem-03-bottom-left.svg": "题干小图 3：圆形竖向二等分，右半部分为深棕色实心填充。",
  "gap-question.svg": "问号空缺：深棕色问号居中显示。",
  "option-a.svg": "选项 A：圆形竖向二等分，左半部分为深棕色实心填充。",
  "option-b.svg": "选项 B：圆形竖向二等分，右半部分为深棕色实心填充。",
  "option-c.svg": "选项 C：圆形横向二等分，上半部分为深棕色实心填充。",
  "option-d.svg": "选项 D：圆形横向二等分，下半部分为深棕色实心填充。",
  "option-e.svg": "选项 E：圆形左半部分为竖向条纹，右半部分为空白。",
  "option-f.svg": "选项 F：圆形上半部分为横向条纹，下半部分为空白。",
  "option-g.svg": "选项 G：圆形右半部分为竖向条纹，左半部分为空白。",
  "option-h.svg": "选项 H：圆形下半部分为横向条纹，上半部分为空白。"
};

const q2Descriptions: Record<string, string> = {
  "stem-overall.svg": "题干组合图整体：2×2 方格内依次呈现三个条纹正方形和一个问号空缺。",
  "stem-01-top-left.svg": "题干小图 1：正方形左半部分为竖向条纹，右半部分为空白。",
  "stem-02-top-right.svg": "题干小图 2：正方形上半部分为横向条纹，下半部分为空白。",
  "stem-03-bottom-left.svg": "题干小图 3：正方形右半部分为竖向条纹，左半部分为空白。",
  "gap-question.svg": "问号空缺：深棕色问号居中显示。",
  "option-a.svg": "选项 A：正方形由左下至右上对角线分割，左上三角区域为横向条纹。",
  "option-b.svg": "选项 B：正方形由左上至右下对角线分割，左下三角区域为竖向条纹。",
  "option-c.svg": "选项 C：正方形左半部分为较疏的竖向条纹，右半部分为空白。",
  "option-d.svg": "选项 D：正方形上半部分为竖向条纹，下半部分为空白。",
  "option-e.svg": "选项 E：正方形右半部分为竖向条纹，左半部分为空白。",
  "option-f.svg": "选项 F：正方形下半部分为竖向条纹，上半部分为空白。",
  "option-g.svg": "选项 G：正方形下半部分为横向条纹，上半部分为空白。",
  "option-h.svg": "选项 H：正方形左半部分为较密的竖向条纹，右半部分为空白。"
};

function createSeedAssets(questionId: "q1" | "q2", descriptions: Record<string, string>): AssetRecord[] {
  return Object.entries(descriptions).map(([fileName, alt]) => ({
    id: `asset_${questionId}_${fileName.replace(".svg", "").replaceAll("-", "_")}`,
    fileName,
    type: "svg",
    url: `/assets/questions/${questionId}/${fileName}`,
    alt,
    width: 160,
    height: 160,
    localDataUrl: null,
    source: "seed",
    createdAt: now
  }));
}

const assetId = (questionId: "q1" | "q2", fileName: string) =>
  `asset_${questionId}_${fileName.replace(".svg", "").replaceAll("-", "_")}`;

function options(questionId: "q1" | "q2") {
  return ["A", "B", "C", "D", "E", "F", "G", "H"].map((key) => ({
    key,
    assetId: assetId(questionId, `option-${key.toLowerCase()}.svg`)
  }));
}

export const seedAssets: AssetRecord[] = [
  ...createSeedAssets("q1", q1Descriptions),
  ...createSeedAssets("q2", q2Descriptions)
];

export const seedQuestions: QuestionDraftInput[] = [
  {
    id: "q_1",
    title: "第【1】题｜图形规律推理",
    type: "graphic_pattern",
    status: "published",
    difficulty: "easy",
    description: "观察 2×2 方格中圆形分割方向与深棕色填充位置的变化规律，选择问号处应出现的图形。",
    instruction: "点击你认为正确的选项。",
    tags: ["图形规律", "空间推理"],
    knowledgePoints: ["图形方向", "填充位置"],
    payload: {
      type: "graphic_pattern",
      answerMode: "single",
      stem: {
        layout: { type: "grid", rows: 2, cols: 2 },
        overallAssetId: assetId("q1", "stem-overall.svg"),
        cells: [
          { row: 1, col: 1, assetId: assetId("q1", "stem-01-top-left.svg"), type: "figure" },
          { row: 1, col: 2, assetId: assetId("q1", "stem-02-top-right.svg"), type: "figure" },
          { row: 2, col: 1, assetId: assetId("q1", "stem-03-bottom-left.svg"), type: "figure" },
          { row: 2, col: 2, assetId: assetId("q1", "gap-question.svg"), type: "gap" }
        ]
      },
      options: options("q1")
    },
    answer: {
      answerMode: "single",
      correct: ["D"],
      explanation: "圆形在横向位置上由左半填充变为上半填充，在纵向位置上由左半填充变为右半填充，因此缺失处应为横向二等分且下半部分填充。",
      score: 1
    }
  },
  {
    id: "q_2",
    title: "第【2】题｜图形规律推理",
    type: "graphic_pattern",
    status: "published",
    difficulty: "easy",
    description: "观察 2×2 方格中正方形条纹方向与条纹位置的变化规律，选择问号处应出现的图形。",
    instruction: "点击你认为正确的选项。",
    tags: ["图形规律", "空间推理"],
    knowledgePoints: ["条纹方向", "位置变化"],
    payload: {
      type: "graphic_pattern",
      answerMode: "single",
      stem: {
        layout: { type: "grid", rows: 2, cols: 2 },
        overallAssetId: assetId("q2", "stem-overall.svg"),
        cells: [
          { row: 1, col: 1, assetId: assetId("q2", "stem-01-top-left.svg"), type: "figure" },
          { row: 1, col: 2, assetId: assetId("q2", "stem-02-top-right.svg"), type: "figure" },
          { row: 2, col: 1, assetId: assetId("q2", "stem-03-bottom-left.svg"), type: "figure" },
          { row: 2, col: 2, assetId: assetId("q2", "gap-question.svg"), type: "gap" }
        ]
      },
      options: options("q2")
    },
    answer: {
      answerMode: "single",
      correct: ["G"],
      explanation: "条纹位置从左半到上半，再到右半，缺失位置应延续为下半；方向与上半示例保持横向条纹，因此选择 G。",
      score: 1
    }
  }
];
