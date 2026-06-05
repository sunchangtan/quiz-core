## ADDED Requirements

### Requirement: 前端必须提供本地题目管理页面
系统 MUST 提供无后台题目管理页面，用于查看、筛选、创建、编辑、预览、发布、归档和删除本地题目。

#### Scenario: 查看题目列表
- **WHEN** 用户打开题库管理页
- **THEN** 系统 MUST 从浏览器 SQLite 加载题目列表
- **AND** 列表 MUST 展示题目标题、题型、状态、难度、标签和更新时间

#### Scenario: 筛选题目
- **WHEN** 用户按题型、状态、难度或标签筛选
- **THEN** 系统 MUST 只展示匹配条件的本地题目

### Requirement: 前端必须支持题目创建和编辑
系统 MUST 支持在浏览器内创建和编辑单选、多选和图形规律题，并保存到本地 SQLite。

#### Scenario: 创建单选题
- **WHEN** 用户填写单选题标题、选项、答案和解析并保存
- **THEN** 系统 MUST 写入题目、payload、答案和解析
- **AND** 题目 MUST 可在预览中展示

#### Scenario: 编辑图形规律题
- **WHEN** 用户编辑图形规律题的题干布局、空缺位置、选项素材和答案
- **THEN** 系统 MUST 更新本地 payload、素材引用、答案和更新时间

### Requirement: 本地题目必须有简化状态
系统 MUST 支持 `draft`、`published`、`archived` 三种本地状态。

#### Scenario: 发布题目
- **WHEN** 用户将题目状态切换为 `published`
- **THEN** 练习页面 MUST 能读取该题

#### Scenario: 归档题目
- **WHEN** 用户将题目状态切换为 `archived`
- **THEN** 练习页面 MUST NOT 展示该题
- **AND** 历史作答记录 MUST 保留

### Requirement: 保存前必须执行本地校验
系统 MUST 在保存题目前校验题型 payload、素材引用、答案和解析。

#### Scenario: 答案缺失
- **WHEN** 用户保存没有正确答案的客观题
- **THEN** 系统 MUST 阻止保存
- **AND** 系统 MUST 显示答案缺失错误

#### Scenario: 图形选项素材缺失
- **WHEN** 用户保存缺少选项素材的图形规律题
- **THEN** 系统 MUST 阻止保存
- **AND** 系统 MUST 标出缺失的选项
