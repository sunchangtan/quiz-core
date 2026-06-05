---
name: quiz-visual-material-extraction
description: Use when extracting, cropping, describing, or generating webpage-ready quiz materials from original visual reasoning question images, especially docs/images source photos, 图形规律推理, 题干拆分, option assets, or alt text.
---

# Quiz Visual Material Extraction

## Core Rule

Always work from the original image, not from previously generated descriptions or placeholder assets. First verify the real question number, page orientation, stem structure, and option count in the source image.

## When to Use

Use this skill when the user asks to:
- 将原图整理成网页测试题素材
- 提取 `docs/images/` 中的图形规律推理题
- 裁剪题干、问号、选项图形，或生成网页 alt 文本
- 批量处理多张书页照片中的题目

## Workflow

1. Inspect the original image before writing output.
   - If one photo contains multiple questions, identify each real question number from the page.
   - Rotate/normalize page photos before cropping or describing.
   - Do not assume filenames imply question order.
   - If a requested question is not fully present, state that clearly.

2. Describe the stem structure strictly from the image.
   - Common structures include 2x2, 3x3, horizontal sequence, vertical sequence, triangular layout, ring layout, arrow layout, table layout, or irregular layouts.
   - Do not default to 2x2.
   - Record missing/question-mark cells exactly where they appear.

3. Split materials by the original visual content.
   - Stem overall image.
   - Each individual stem subfigure.
   - Question mark or blank/missing element.
   - Each option figure by its actual option letters.
   - If the prompt says A-H but the image shows A-D, A-L, A-P, or another set, follow the original image and note the actual option range.

4. Generate text output without revealing the answer.
   - No answer.
   - No analysis.
   - No hint toward the correct option.
   - The description should guide observation of the pattern and selecting an option.

5. Generate or crop figures as standalone webpage assets.
   - Keep only the figure itself.
   - Remove question number, option letters, prompt text, answer, analysis, whole-paper frame, card border, shadow, and decoration.
   - Use pure white background and deep brown lines.
   - Center every figure.
   - Preserve original direction, position, stripe count, fill position, line thickness, and proportions.
   - If photo glare makes colors faint, restore the intended deep brown consistently.

6. Verify before claiming completion.
   - Check question-to-image mapping against the original photo.
   - Check all expected assets exist.
   - Check there are no repeated placeholder images masquerading as different options.
   - For batch work, create or update a crop/map record so the source image and question number are traceable.

## Required Output Template

Use this structure for each question:

```markdown
## 第【X】题｜图形规律推理

### 一、题目文字
1. 题目标题：第【X】题｜图形规律推理
2. 题目描述：观察……的变化规律，选择问号处应出现的图形。
3. 操作提示：点击你认为正确的选项。

### 二、题干结构说明
严格说明题干组合图的真实结构、排列方式、已知元素位置和问号/空缺位置。

### 三、图形素材拆分
1. 题干组合图整体一张：`...`
2. 题干组合图中的每一个小图形：`...`
3. 问号或空缺元素：`...`
4. 选项图形：按原图实际选项列出，例如 `option-a` 至 `option-h`。

### 四、每个图形的文字描述
- `...`：一句简短描述，适合作为网页 alt 文本或素材命名。

### 五、统一图形要求
只保留图形本身；纯白背景；深棕色线条；居中；保持原题方向、位置、条纹数量、填充位置、线条粗细和图形比例。
```

## Project Notes

For this repository, source photos normally live in `docs/images/`. Prefer writing extracted/cropped materials under `docs/web-test-materials/` and mirrored public assets under `public/assets/` when creating files. Preserve a machine-readable mapping such as `crop-map.json` for batch extraction.

## Common Mistakes

- Treating all photos as single-question images.
- Assuming all stems are 2x2.
- Assuming all option sets are A-H.
- Using generated SVG placeholders instead of inspecting the original photo.
- Cropping by fixed page halves without checking book gutter overlap.
- Claiming completion without previewing representative questions from the beginning, middle, and end of the batch.
