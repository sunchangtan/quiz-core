## Context

用户将目标从生产级后台题库再次调整为“先生成无后台的前端页面，使用浏览器 SQLite 数据库”。当前仓库已有 `docs/web-test-materials` 两道图形规律题和 OpenSpec 变更目录，但尚未实现应用代码。

本设计采用浏览器本地优先架构：页面、数据访问、题目管理、素材元数据、作答和判分全部运行在浏览器内。浏览器 SQLite 是唯一持久化层；没有服务端 API、没有远程数据库、没有登录权限。该方案适合快速验证题库结构、编辑体验、作答体验和数据模型，同时保留后续迁移到后端的字段边界。

## Goals / Non-Goals

**Goals:**

- 生成可运行的前端页面应用，首屏不是营销页，而是题库/练习工具界面。
- 使用浏览器 SQLite 保存题目、payload、答案、解析、素材元数据、标签、知识点和作答记录。
- 初始化时导入 `docs/web-test-materials` 两道图形规律题作为示例数据。
- 提供本地题库管理：列表、筛选、创建、编辑、预览、发布状态切换、删除。
- 支持首批题型：`choice` 单选/多选、`graphic_pattern` 图形规律。
- 提供本地素材库：示例 SVG 引用、用户图片导入、预览、alt 文本和引用关系。
- 提供学生练习：题目展示、选项选择、提交、本地判分、结果展示、错题记录。
- 提供导入导出：题库 JSON、SQLite 快照或等价本地备份，支持重置示例数据。
- 在前端隔离“练习展示数据”和“答案数据”，避免题目渲染组件直接依赖答案字段。

**Non-Goals:**

- 不实现服务端 API、Node 后端、PostgreSQL、Prisma、对象存储、RBAC、审计日志和后台任务。
- 不实现多用户协作、云同步、登录、权限、正式考试排期和服务端防作弊。
- 不保证浏览器清理站点数据后的数据恢复；恢复依赖用户导出的备份文件。
- 不实现全部扩展题型的完整编辑器；首版实现单选、多选和图形规律题。

## Decisions

### 1. 采用纯前端单页应用

应用使用 Vite + React + TypeScript 或现有前端栈等价实现。路由按功能拆分：

- `/`：题库工作台
- `/library`：题目管理
- `/assets`：素材库
- `/practice`：练习答题
- `/attempts`：作答记录/错题
- `/settings`：导入导出、重置数据

不使用 Next.js API Route 或任何服务端接口，因为本阶段明确要求无后台。

### 2. 浏览器 SQLite 作为本地持久化层

数据通过 `src/db` 访问。优先使用 SQLite WASM + OPFS 持久化，使数据以 SQLite 数据库形式保存在浏览器来源空间内；如果运行环境不支持 OPFS，则降级到 IndexedDB-backed 存储或提示用户当前浏览器不支持持久 SQLite。

推荐表结构：

- `questions`
- `question_payloads`
- `answers`
- `assets`
- `question_assets`
- `tags`
- `knowledge_points`
- `question_tags`
- `question_knowledge_points`
- `attempts`
- `schema_migrations`

所有 SQL 访问通过 repository 封装，页面不直接拼 SQL。

### 3. 本地 schema 仍保持后端可迁移边界

虽然没有后台，字段命名仍沿用可迁移模型：`Question`、`QuestionPayload`、`Asset`、`Answer`、`Attempt`。答案和解析保存在 `answers` 表，题目展示 DTO 由 repository 生成，练习渲染组件只接收公开展示数据。

这样后续迁移到服务端时，可以将浏览器 SQLite 数据导出为 JSON，再导入后台数据库。

### 4. 题目状态简化为本地发布控制

本地状态只保留：

- `draft`
- `published`
- `archived`

无审核流、无 RBAC。题库管理页面可以切换发布状态；练习页面只展示 `published` 题目。删除题目前需要提示会影响本地作答记录展示；归档题目不在练习列表展示，但历史作答仍保留。

### 5. 素材管理分为静态示例素材和用户导入素材

示例素材来自 `docs/web-test-materials/q1` 和 `q2`，实施时复制到前端可访问的静态目录，例如 `public/assets/questions/q1` 和 `public/assets/questions/q2`。

用户导入素材使用浏览器 File API 读取，保存为 Blob/Object URL 对应的本地记录；如果 SQLite 适配层支持 Blob，可保存小体积图片 Blob，否则将文件转为 data URL 存储在 `assets.localDataUrl`。素材表必须保存 `alt` 文本和原始文件名。

### 6. 本地判分在业务层执行

`src/question-types/scoring` 提供判分函数。客观题按答案 key 比较：

- 单选：提交 key 等于唯一正确 key
- 多选：提交集合与正确集合完全一致
- 图形规律：按选项 key 判分，当前两道示例题答案为第 1 题 `D`、第 2 题 `G`

提交后写入 `attempts`，并返回得分、是否正确、正确答案和解析用于结果展示。

### 7. 导入导出作为无后台数据安全出口

因为数据只存在浏览器，必须提供导出能力。导出格式至少支持题库 JSON，内容包括题目、payload、答案、解析、素材元数据、标签、知识点和作答记录。可选提供 SQLite 数据库文件导出。

导入前先校验 JSON 结构和题型 payload，展示错误列表；确认后写入 SQLite。重置示例数据需要二次确认。

## Risks / Trade-offs

- [Risk] 浏览器清理站点数据会删除题库 -> Mitigation：在设置页提供醒目的导出备份入口和最近备份提示。
- [Risk] SQLite WASM/OPFS 浏览器兼容性不一致 -> Mitigation：启动时检测能力，不支持时显示明确提示或使用 IndexedDB fallback。
- [Risk] 无后台意味着答案无法真正防泄露 -> Mitigation：仅在组件边界隔离答案；文档明确本方案适合本地练习和演示，不适合正式考试防作弊。
- [Risk] data URL/Blob 存储大图会膨胀数据库 -> Mitigation：限制导入图片大小，首版建议 2MB 以内，并提示压缩。
- [Risk] 本地编辑误删数据不可恢复 -> Mitigation：危险操作二次确认，导出备份，重置只影响示例数据或经确认清空全部数据。

## Migration Plan

当前没有应用代码和用户数据，因此无需历史数据迁移。

实施步骤：
1. 初始化前端项目和页面路由。
2. 接入浏览器 SQLite 适配层和 schema migration。
3. 复制 `docs/web-test-materials` 示例素材到静态目录。
4. 编写 seed，将两道图形规律题写入浏览器 SQLite。
5. 实现题库管理、素材库、练习、作答记录、导入导出页面。
6. 运行构建、类型检查、单元测试和浏览器人工验证。

回滚方案：删除新增前端应用代码即可恢复到仅有文档素材的状态；浏览器本地数据可通过设置页清空。

## Open Questions

无阻塞问题。实施时若浏览器 SQLite 依赖存在兼容差异，优先保证本地持久化可用，再决定具体适配库。
