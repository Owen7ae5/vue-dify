# 工作流节点形态重构计划 v2

## 背景与目标

基于 `langgenius/dify` 上游源码作为唯一参考，把 `packages/worker-flow` 中的 32 个节点逐步重构成与 Dify 一致的节点内部形态（画布 body）和属性面板样式。

- 不引入 Tailwind，不替换现有 Element Plus 基础。
- 不臆造 Dify 没有的行为：所有结构、命名、变量展示方式均来自上游源码。
- 保持本地 `defineNode`、`WorkflowHost`、`graph action`、面板提交等架构不变。
- 采用“节点级 body 组件 + preview fallback”的渐进方式，从简单到复杂分批迁移；复杂节点每批开始前与用户确认。

## 上游关键参考文件

| 文件                                                                              | 作用                                                                                             |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `web/app/components/workflow/nodes/_base/components/field.tsx`                    | `Field`：标题区、operations、tooltip、required 星号、可折叠                                      |
| `web/app/components/workflow/nodes/_base/components/split.tsx`                    | `Split`：0.5px 水平分隔线                                                                        |
| `web/app/components/workflow/nodes/_base/components/selector.tsx`                 | `TypeSelector`：带触发标签和下拉列表的语言/类型选择器                                            |
| `web/app/components/workflow/nodes/_base/components/variable/var-list.tsx`        | `VarList`：变量名输入 + 变量引用选择 + 拖拽 + 删除                                               |
| `web/app/components/workflow/nodes/_base/components/variable/output-var-list.tsx` | `OutputVarList`：输出变量名 + 类型选择 + 删除，按 `outputKeyOrders` 排序                         |
| `web/app/components/workflow/nodes/_base/node.tsx`                                | `BaseNode`：壳层、Header、Description、Handle、选中态、节点 body 插槽                            |
| `web/app/components/workflow/nodes/_base/node-sections.tsx`                       | `NodeBody`（仅对 Iteration/Loop 做 grow 包装）、`NodeDescription`                                |
| `web/app/components/workflow/nodes/start/node.tsx`                                | Start 画布 body：列出输入变量名 + required 标签 + 类型图标                                       |
| `web/app/components/workflow/nodes/start/panel.tsx`                               | Start 面板：`Field` + `VarList` + `Split` + 默认 `userinput.query` / `userinput.files`           |
| `web/app/components/workflow/nodes/end/node.tsx`                                  | End 画布 body：展示每条输出引用的上游变量                                                        |
| `web/app/components/workflow/nodes/end/panel.tsx`                                 | End 面板：`Field`(required) + `VarList`                                                          |
| `web/app/components/workflow/nodes/code/node.tsx`                                 | Code 画布 body：空，无任何摘要                                                                   |
| `web/app/components/workflow/nodes/code/panel.tsx`                                | Code 面板：输入变量区 + Split + CodeEditor（标题处用 `TypeSelector` 选语言）+ Split + 输出变量区 |

源码链接根：`https://github.com/langgenius/dify/tree/main/web/app/components/workflow/nodes`

## 对上游 UI 的关键观察

### 1. `Field`

- 标题使用大写/小写样式区分（`isSubTitle`）
- 右侧可放 `operations`（按钮/图标）
- 支持 `required` 红色星号、`warningDot` 黄色警告点、`tooltip` 信息提示
- 支持 `supportFold` 折叠，点击标题切换
- 内容区与标题区分隔，默认非内联

### 2. `Split`

- 仅是一条高 0.5px、颜色 `bg-divider-subtle` 的分隔线
- 无 padding，需要由调用方控制上下间距

### 3. `TypeSelector`

- 不是单选按钮组，而是一个“触发标签 + 下拉列表”
- 当前值显示为标签文本，旁边有下拉箭头
- 选项列表为浮层，每项 hover 高亮，可勾选当前项
- Code 面板中用它作为 CodeEditor 标题的一部分来选择 `python3` / `javascript`

### 4. `VarList`

- 每行左侧输入变量名，右侧是变量引用选择器
- 支持拖拽排序（拖拽柄 hover 显示）
- 变量名变更时做重名校验、空格转下划线
- 删除按钮在只读态下隐藏
- 本项目已有 `VarSelect`，可直接复用其变量选择能力，再补充输入框和删除

### 5. `OutputVarList`

- 输入变量名（grow）+ 类型选择器 + 删除
- 通过 `outputKeyOrders` 数组保证顺序
- 变量名变更时同步 `outputs` 字典的 key，并删除旧 key

### 6. `BaseNode` 与 `NodeBody`

- `BaseNode` 只负责：外壳、Header、Description、Handle、选中/运行态边框
- 真正的节点内部内容由节点自己的 `node.tsx` 组件作为 `children` 传入
- `NodeSections.NodeBody` 只是对 `Iteration` / `Loop` 做 `grow px-1 pb-1` 的包装，不是通用 body
- 大部分节点的 body 直接就是自己的 `children`，不要再套一个通用 `NodeBody.vue` 来做 chips/text 分发

### 7. 节点级 body 示例

- **Start body**：列出所有 `variables`，每行显示变量名、required 标签、类型图标
- **End body**：列出 `outputs` 中已配置引用的上游变量（类似 `VariableLabelInNode`）
- **Code body**：完全为空，`<div></div>`，不在画布显示任何摘要

## 实施阶段

### Phase 0：重建最小 Dify 风格基础组件（3 天）

按上游结构复刻以下基础组件，组件名保持多单词；目录统一放在 `packages/worker-flow/forms/src/components/panel/`：

1. `Field.vue` -> 改名为 `PanelField.vue`（避免 `vue/multi-word-component-names`）
   - props：`title`、`operations` slot、`required`、`tooltip`、`supportFold`、`inline`
   - 标题样式：大写、字号/字重与 Dify 一致；可用 `panel-fields.scss` 变量近似
2. `PanelSplit.vue`
3. `PanelTypeSelector.vue`
4. `PanelVarList.vue`
5. `PanelOutputVarList.vue`

仅实现上游已实现的功能：

- 不引入拖拽排序（Phase 1 之后再评估）
- 不引入 `filterVar`、`isSupportConstantValue` 等高级能力，先做最简版
- 类型选择器先用 Element Plus `ElSelect` 模拟 Dify 的下拉样式

### Phase 1：试点 Start / End / Code（4 天）

**画布 body（每个节点新增 `Body.vue`）**

- `start/Body.vue`
  - 接收 `data`
  - 遍历 `variables`，渲染成带类型图标和 required 标签的行
  - 空变量列表：与上游一致，不渲染 body（返回 null）
- `end/Body.vue`
  - 接收 `data` / `nodeId`
  - 过滤 `outputs` 中 `value_selector.length > 0` 的项
  - 使用 `createVariableResolver` 解析上游节点，展示变量引用（可复用 `VariableLabelInNode` 思路）
  - 无输出引用：返回 null
- `code/Body.vue`
  - 空实现，与 Dify 一致

**面板**

- `start/Panel.vue`：使用 `PanelField` + `PanelVarList`，再展示默认 `userinput.query` / `userinput.files`
- `end/Panel.vue`：使用 `PanelField`（required）+ `PanelVarList`
- `code/Panel.vue`：
  - 输入变量区：`PanelField` + `PanelVarList`
  - `PanelSplit`
  - 代码区：`ElInput type=textarea`，标题位放 `PanelTypeSelector`（与 Dify 一致）
  - `PanelSplit`
  - 输出变量区：`PanelField`（required）+ `PanelOutputVarList`

同时更新 `BaseNode.vue`：

- 保留现有 header / description / handles
- 如果节点定义提供 `body` 组件，渲染该组件
- 没有 `body` 时继续用现有 `preview` 机制
- 不再用一个通用 `NodeBody.vue` 封装所有节点

更新相关 DOM 测试：

- `base-node.dom.test.ts` 中 Start/End 的断言改回 `.base-node__chip` / `.base-node__empty`
- `panels.dom.test.ts` 按新组件结构调整

### Phase 2：简单节点批量迁移（按批确认）

从易到难，每批 3-5 个节点：

- 第二批：`answer`、`template-transform`、`assigner`、`variable-aggregator`
- 第三批：`http-request`、`knowledge-retrieval`、`knowledge-index`、`list-operator`
- 第四批：`llm`、`agent`、`agent-v2`

每个节点：

1. 先抓取其上游 `node.tsx` 和 `panel.tsx`
2. 在本地定义中增加 `body` 组件（画布里只放关键摘要）
3. 面板复用 `PanelField`、`PanelSplit`、`PanelVarList`、`PanelOutputVarList` 等
4. 用户确认视觉后再继续下一批

### Phase 3：复杂节点（每批必须确认）

- `if-else`：动态 branch handles，保持现有 branch 渲染，只补充 body（如有需要，上游 body 为空）
- `question-classifier`：分支 + 分类逻辑
- `iteration`、`loop`、`loop-start`、`loop-end`：容器节点特殊处理
- `tool`、`trigger-plugin`、`trigger-schedule`、`trigger-webhook`：触发器/插件类
- `human-input`：人审节点

## 验收标准

- `pnpm verify`（format + lint + typecheck + test）全部通过
- 迁移节点需在 Playground 中打开对应 DSL 时，画布 body 和右侧面板与 Dify 布局一致
- 每个节点 body 必须能随时回退到现有 `preview` 行为（通过未提供 `body` 实现）
- 复杂节点在编码前需得到用户书面/明确确认

## 风险与约束

- **不要** 新增 UI 框架或 Tailwind 依赖。
- **不要** 修改 `core`、`dsl` 的节点数据契约。
- 已有的 `VarSelect`、`InputVarsField` 等应尽量复用，只在样式上向 Dify 靠拢。
- 画布 body 中只做展示，不做写操作；所有数据修改仍通过 `usePanelCommit` / `panel-host` 完成。
