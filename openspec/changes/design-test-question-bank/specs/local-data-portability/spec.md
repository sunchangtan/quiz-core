## ADDED Requirements

### Requirement: 系统必须支持导出本地题库
系统 MUST 支持将浏览器 SQLite 中的题库数据导出为可备份文件。

#### Scenario: 导出题库 JSON
- **WHEN** 用户点击导出题库
- **THEN** 系统 MUST 下载包含题目、payload、答案、解析、素材元数据、标签、知识点和作答记录的 JSON 文件

#### Scenario: 导出前提示
- **WHEN** 用户准备导出
- **THEN** 系统 MUST 提示导出文件包含答案和解析

### Requirement: 系统必须支持导入本地题库
系统 MUST 支持从 JSON 文件导入题库数据，并在写入 SQLite 前执行校验。

#### Scenario: 导入合法 JSON
- **WHEN** 用户选择合法题库 JSON
- **THEN** 系统 MUST 展示导入摘要
- **AND** 用户确认后系统 MUST 写入浏览器 SQLite

#### Scenario: 导入非法 JSON
- **WHEN** 用户选择结构错误或题型 payload 不合法的 JSON
- **THEN** 系统 MUST 阻止导入
- **AND** 系统 MUST 展示校验错误列表

### Requirement: 系统必须支持重置示例数据
系统 MUST 支持清空并重新导入 `docs/web-test-materials` 两道示例题。

#### Scenario: 重置示例数据
- **WHEN** 用户确认重置示例数据
- **THEN** 系统 MUST 清理示例题相关本地记录
- **AND** 系统 MUST 重新写入两道图形规律题和对应素材元数据

### Requirement: 系统必须提示本地数据风险
系统 MUST 在设置页说明浏览器本地数据可能因清理站点数据而丢失。

#### Scenario: 查看设置页
- **WHEN** 用户打开设置页
- **THEN** 系统 MUST 展示本地数据风险说明
- **AND** 系统 MUST 提供导出备份入口
