## ADDED Requirements

### Requirement: 使用浏览器 SQLite 保存题库数据
系统 MUST 在浏览器本地 SQLite 数据库中保存题目、payload、答案、解析、素材元数据、标签、知识点和作答记录。

#### Scenario: 初始化本地数据库
- **WHEN** 用户首次打开应用
- **THEN** 系统 MUST 创建浏览器 SQLite 数据库
- **AND** 系统 MUST 创建题库所需表结构
- **AND** 系统 MUST 记录 schema migration 版本

#### Scenario: 重新打开应用
- **WHEN** 用户关闭并重新打开同一浏览器来源下的应用
- **THEN** 系统 MUST 从浏览器 SQLite 中恢复已有题库数据

### Requirement: 本地数据库必须支持 schema migration
系统 MUST 支持浏览器 SQLite schema 版本迁移，避免应用升级后破坏已有本地数据。

#### Scenario: 应用版本包含新 migration
- **WHEN** 应用启动且发现本地 schema 版本落后
- **THEN** 系统 MUST 按顺序执行缺失 migration
- **AND** 系统 MUST 更新 `schema_migrations`

#### Scenario: migration 执行失败
- **WHEN** migration 过程中发生错误
- **THEN** 系统 MUST 阻止继续进入应用主流程
- **AND** 系统 MUST 展示本地数据库初始化失败提示

### Requirement: 本地 seed 必须导入两道图形规律题
系统 MUST 将 `docs/web-test-materials` 中两道图形规律题作为初始 seed 数据写入浏览器 SQLite。

#### Scenario: 首次 seed 示例题
- **WHEN** 本地数据库为空
- **THEN** 系统 MUST 创建第 1 题和第 2 题
- **AND** 两道题 MUST 是 `graphic_pattern` 类型
- **AND** 第 1 题正确答案 MUST 是 `D`
- **AND** 第 2 题正确答案 MUST 是 `G`

### Requirement: 题目展示 DTO 必须隔离答案
系统 MUST 通过 repository 生成题目展示 DTO，练习渲染组件 MUST NOT 直接读取答案表。

#### Scenario: 获取练习题展示数据
- **WHEN** 练习页面读取已发布题目
- **THEN** 返回数据 MUST 包含标题、描述、操作提示、payload 和素材元数据
- **AND** 返回数据 MUST NOT 包含正确答案和解析

#### Scenario: 提交后判分
- **WHEN** 用户提交答案
- **THEN** 判分逻辑 MUST 从本地答案表读取正确答案
- **AND** 判分结果 MAY 返回正确答案和解析用于结果展示
