## ADDED Requirements

### Requirement: 前端必须提供本地素材库
系统 MUST 提供本地素材库页面，用于查看示例素材和用户导入素材。

#### Scenario: 查看示例素材
- **WHEN** 用户打开素材库
- **THEN** 系统 MUST 展示第 1 题和第 2 题的 SVG 题干与选项素材
- **AND** 每个素材 MUST 显示文件名和 alt 文本

#### Scenario: 搜索素材
- **WHEN** 用户输入文件名或 alt 关键字
- **THEN** 系统 MUST 过滤素材列表

### Requirement: 前端必须支持用户导入图片素材
系统 MUST 支持用户通过浏览器 File API 导入 SVG、PNG、JPG 素材，并写入本地素材元数据。

#### Scenario: 导入合法图片
- **WHEN** 用户选择合法图片文件
- **THEN** 系统 MUST 创建素材记录
- **AND** 系统 MUST 保存文件名、类型、alt、尺寸或可用元数据

#### Scenario: 导入过大文件
- **WHEN** 用户导入超过本地限制的图片
- **THEN** 系统 MUST 拒绝导入
- **AND** 系统 MUST 显示文件大小限制提示

### Requirement: 素材必须可用于题目编辑
系统 MUST 允许用户在题目编辑器中选择素材库中的素材。

#### Scenario: 选择选项素材
- **WHEN** 用户在图形规律题编辑器中为选项选择素材
- **THEN** 系统 MUST 将对应 `assetId` 写入题目 payload

### Requirement: 删除素材前必须检查本地引用
系统 MUST 防止删除仍被题目引用的素材。

#### Scenario: 删除被引用素材
- **WHEN** 用户删除已被题目 payload 引用的素材
- **THEN** 系统 MUST 阻止删除
- **AND** 系统 MUST 展示引用该素材的题目
