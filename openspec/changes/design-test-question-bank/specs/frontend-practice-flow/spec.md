## ADDED Requirements

### Requirement: 前端必须提供练习答题页面
系统 MUST 提供练习页面，用于展示本地已发布题目并完成作答。

#### Scenario: 打开练习页面
- **WHEN** 用户打开练习页面
- **THEN** 系统 MUST 从浏览器 SQLite 加载 `published` 题目
- **AND** 系统 MUST 默认展示第一道可练习题

#### Scenario: 没有已发布题目
- **WHEN** 本地没有 `published` 题目
- **THEN** 系统 MUST 展示空状态
- **AND** 系统 MUST 提供前往题库管理或重置示例数据的入口

### Requirement: 前端必须按题型渲染题目
系统 MUST 使用题型 renderer 映射渲染 `choice` 和 `graphic_pattern` 题型。

#### Scenario: 渲染图形规律题
- **WHEN** 当前题目类型为 `graphic_pattern`
- **THEN** 页面 MUST 展示题干布局、空缺位置、操作提示和图形选项
- **AND** 图形素材 MUST 使用 alt 文本

#### Scenario: 渲染选择题
- **WHEN** 当前题目类型为 `choice`
- **THEN** 页面 MUST 根据 `answerMode` 渲染单选或多选交互

### Requirement: 前端必须支持本地提交和判分
系统 MUST 在浏览器端校验提交答案并根据本地答案表判分。

#### Scenario: 提交正确答案
- **WHEN** 用户提交正确答案
- **THEN** 系统 MUST 写入本地作答记录
- **AND** 系统 MUST 展示正确、得分、正确答案和解析

#### Scenario: 提交错误答案
- **WHEN** 用户提交错误答案
- **THEN** 系统 MUST 写入本地作答记录
- **AND** 系统 MUST 展示错误、0 分、正确答案和解析

#### Scenario: 未选择时提交
- **WHEN** 用户未选择答案并提交
- **THEN** 系统 MUST 阻止提交
- **AND** 系统 MUST 显示需要选择答案的提示

### Requirement: 前端必须记录错题
系统 MUST 根据本地作答记录提供错题查看能力。

#### Scenario: 查看错题
- **WHEN** 用户打开错题页面
- **THEN** 系统 MUST 展示本地答错的题目和最近一次错误答案
