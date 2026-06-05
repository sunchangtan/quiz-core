## Why

当前生产级后台方案范围过大，超出了现阶段“先做可用题库前端页面”的目标。需要先调整为无后台的浏览器端题库应用：题目、答案、素材元数据和作答记录都保存在浏览器 SQLite 中，先完成本地管理、练习、判分和数据导入导出的完整闭环。

## What Changes

- 将方案从“生产级后台题库平台”调整为“无后台前端题库应用”。
- 使用前端应用承载全部页面和业务逻辑，不实现服务端 API、PostgreSQL、Prisma、RBAC、审计、后台任务和生产运维能力。
- 使用浏览器 SQLite 作为本地数据库，保存题目、题型 payload、素材元数据、答案、解析、标签、知识点和作答记录。
- 使用 `docs/web-test-materials` 中两道图形规律题作为初始 seed 数据和验收样例。
- 实现本地题库管理页面：题目列表、筛选、创建/编辑、预览、发布状态切换、删除。
- 实现本地素材管理：引用静态 SVG 示例素材，支持用户导入图片素材并写入本地数据库元数据。
- 实现学生练习页面：题目展示、图形选项点击、提交、浏览器端判分、结果展示和错题记录。
- 实现本地导入导出：导出题库 JSON/SQLite 快照，导入题目 JSON 和素材元数据，支持重置示例数据。
- 保留后续迁移到后台服务的模型边界，但本次实现不依赖任何远程服务。

## Capabilities

### New Capabilities
- `browser-question-store`: 定义浏览器 SQLite 本地题库 schema、初始化、seed、迁移和数据访问。
- `frontend-question-authoring`: 定义无后台题目管理页面、题目编辑、预览、发布状态和本地校验。
- `frontend-asset-library`: 定义前端素材引用、导入、预览、alt 文本和素材元数据管理。
- `frontend-practice-flow`: 定义学生练习页面、题目渲染、选择交互、本地判分和结果展示。
- `local-data-portability`: 定义本地题库导入、导出、备份、恢复和重置示例数据。

### Modified Capabilities

无。

## Impact

- 新增前端应用结构，建议使用 Vite/React/TypeScript 或等价纯前端栈。
- 新增浏览器 SQLite 依赖或适配层，优先使用 SQLite WASM + OPFS，必要时提供 IndexedDB fallback。
- 新增 `src/db`、`src/repositories`、`src/question-types`、`src/pages`、`src/components`、`src/assets` 等前端模块。
- 新增本地 schema、seed、迁移脚本、repository、题型渲染器和判分逻辑。
- 新增静态资源复制或引用方案，使 `docs/web-test-materials/q1`、`q2` 的 SVG 可在页面中展示。
- 新增前端测试和浏览器验证，不新增服务端测试、数据库 migration、后端部署和鉴权配置。
