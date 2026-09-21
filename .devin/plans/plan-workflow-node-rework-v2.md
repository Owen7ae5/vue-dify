# 工作流节点形态重构计划 v2

## 背景与目标

基于 `langgenius/dify` 上游源码作为唯一参考，把 `packages/worker-flow` 中的 32 个节点逐步重构成与 Dify 一致的节点内部形态（画布 body）和属性面板样式。

- 不引入 Tailwind，不替换现有 Element Plus 基础。
- 不臆造 Dify 没有的行为：所有结构、命名、变量展示方式均来自上游源码。
- 保持本地 `defineNode`、`WorkflowOptionHost`、`graph action`、面板提交等架构不变。
- 采用“节点级 body 组件 + preview fallback”的渐进方式，从简单到复杂分批迁移；复杂节点每批开始前与用户确认。

## 上游关键参考文件

| 文件                                                                              | 作用                                                                                                                                                                                             |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `web/app/components/workflow/nodes/_base/components/field.tsx`                    | `Field`：标题区、operations、tooltip、required 星号、可折叠                                                                                                                                      |
| `web/app/components/workflow/nodes/_base/components/split.tsx`                    | `Split`：0.5px 分隔线——太薄不值得封装组件，收敛为 `panel/fields.scss` 的 `&__split` mixin 元素，消费方写 `<ElDivider class="x-panel__split" />`                                                  |
| `web/app/components/workflow/nodes/_base/components/selector.tsx`                 | `TypeSelector`：带触发标签和下拉列表的语言/类型选择器                                                                                                                                            |
| `web/app/components/workflow/nodes/_base/components/variable/var-list.tsx`        | `VarList`：变量名输入 + 变量引用选择 + 拖拽 + 删除（用于 code 等消费上游变量的节点）                                                                                                             |
| `web/app/components/workflow/nodes/_base/components/variable/output-var-list.tsx` | `OutputVarList`：输出变量名 + 类型选择 + 删除，按 `outputKeyOrders` 排序                                                                                                                         |
| `web/app/components/workflow/nodes/_base/components/variable/var-item.tsx`        | `_base` `VarItem`：`VarList` 的行组件（变量名输入 + `VarReference` 选择器 + 删除按钮），与 start 的 `var-item.tsx` 同名不同物                                                                    |
| `web/app/components/workflow/nodes/_base/node.tsx`                                | `BaseNode`：壳层、Header、Description、Handle、选中态、节点 body 插槽                                                                                                                            |
| `web/app/components/workflow/nodes/_base/node-sections.tsx`                       | `NodeBody`（仅对 Iteration/Loop 做 grow 包装）、`NodeDescription`                                                                                                                                |
| `web/app/components/workflow/nodes/start/node.tsx`                                | Start 画布 body：pill 行展示**自己定义的**输入变量（`Variable02` 图标 + 名 + `REQUIRED` + `InputVarTypeIcon`）                                                                                   |
| `web/app/components/workflow/nodes/start/panel.tsx`                               | Start 面板：`Field`（+号 operation 开 `ConfigVarModal`）+ start 本地 `VarList`/`VarItem` 卡片 + `Split` + 只读 `userinput.query`（仅 chat）/ `userinput.files`（恒显示，非 chat 带 LEGACY 徽标） |
| `web/app/components/workflow/nodes/start/components/var-list.tsx`                 | Start 专属 `VarList`：`VarItem` 卡片行 + ReactSortable 拖拽 + 空态提示框；与 `_base` 的 `VarList` 是两个组件                                                                                     |
| `web/app/components/workflow/nodes/start/components/var-item.tsx`                 | `VarItem`：`h-8 rounded-lg border` 卡片；常态显示 required + 类型图标，hover 才显示编辑/删除按钮；编辑走 `ConfigVarModal`                                                                        |
| `web/app/components/workflow/nodes/_base/components/input-var-type-icon.tsx`      | `InputVarTypeIcon`：`InputVarType` → Remix 图标映射                                                                                                                                              |
| `web/app/components/workflow/nodes/_base/components/variable/variable-label.tsx`  | `VariableLabelInNode`：被引用变量的标签（节点图标 + 节点标题 + 变量名 + `VarType` 图标）                                                                                                         |
| `web/app/components/workflow/nodes/end/node.tsx`                                  | End 画布 body：每个非空 `value_selector` 渲染一个 `VariableLabelInNode`，**不显示 output 自身变量名**                                                                                            |
| `web/app/components/workflow/nodes/end/panel.tsx`                                 | End 面板：`Field`(required) + `_base` `VarList`（行内编辑：变量名输入 + 引用选择 + 删除）                                                                                                        |
| `web/app/components/workflow/nodes/code/node.tsx`                                 | Code 画布 body：空，无任何摘要                                                                                                                                                                   |
| `web/app/components/workflow/nodes/code/panel.tsx`                                | Code 面板：输入变量区 + Split + CodeEditor（标题处用 `TypeSelector` 选语言）+ Split + 输出变量区                                                                                                 |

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
- 注意：`_base` `VarList` 的右侧是「上游变量引用选择器」，只适用于 code / end 这类消费 `value_selector` 的节点；Start 的变量是表单定义（`InputVar`：type/label/required/options），上游用的是 start 节点**自己的** `components/var-list.tsx` + `var-item.tsx`（只读卡片 + 弹窗编辑），三个组件不要混用

### 5. `OutputVarList`

- 输入变量名（grow）+ 类型选择器 + 删除
- 上游通过 `outputKeyOrders` 数组保证顺序；本地 code 节点数据只有 `outputs` 字典（`core/src/types/node-data.ts`），且约束禁改数据契约 —— 改用「有序字典重建」：行序取 `Object.keys(outputs)` 插入序，改名时用同位替换重建字典保住位置，不新增序列化字段
- 变量名变更时同步 `outputs` 字典的 key，并删除旧 key

### 6. `BaseNode` 与 `NodeBody`

- `BaseNode` 只负责：外壳、Header、Description、Handle、选中/运行态边框
- 真正的节点内部内容由节点自己的 `node.tsx` 组件作为 `children` 传入
- `NodeSections.NodeBody` 只是对 `Iteration` / `Loop` 做 `grow px-1 pb-1` 的包装，不是通用 body
- 大部分节点的 body 直接就是自己的 `children`，不要再套一个通用 `NodeBody.vue` 来做 chips/text 分发

### 7. 节点级 body 示例 —— Start 与 End 展示方式不同

|          | Start body                                                                                    | End body                                                                                                 |
| -------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 展示内容 | **自己定义的** `variables`（变量名本身）                                                      | **被引用的上游变量**（`outputs[].value_selector` 指向的变量），不显示 output 自身名                      |
| 行结构   | `h-6 rounded-md bg-* px-1` pill：`Variable02` 图标 + 变量名 ‖ `REQUIRED` + `InputVarTypeIcon` | 无 pill 外壳，直接 `VariableLabelInNode`：节点图标 + 节点标题 + 变量名 + `VarType` 图标                  |
| 数据来源 | `data.variables`                                                                              | `getBeforeNodesInSameBranch(id)`（同分支上游）+ `getCurrentVariableType` + `isChatMode` + startNode 兜底 |
| 空态     | `variables` 为空 → `return null`                                                              | 无 `value_selector.length > 0` 的 output → `return null`                                                 |

- **Code body**：完全为空，`<div></div>`，不在画布显示任何摘要

## 落地机制（已对照本地代码确认）

- `NodeDefinition` 新增 `body?: () => Promise<{ default: unknown }>`，与 `panel` 同形（注册表不 import `.vue`，见 `core/registry/types.ts` 注释）。
- 注册表新增 `bodyLoaderOf(type)`；新增 `getNodeBody(type)`（放 `nodes/src/ui/bodies/index.ts`），与 `getNodePanel`（`ui/panels/index.ts`）同构：`defineAsyncComponent` + Map 缓存。
- `BaseNode.vue`：`const body = computed(() => getNodeBody(props.data.type))`，有 body 渲染 `<component :is="body" :id="id" :data="data" />`，否则维持现有 preview 分支 —— 回落路径天然存在。
- Body 组件 props 契约：`{ id: string; data: NodeByType[K] }`，只读展示，不做写操作。
- 画布上解析上游变量：给 core `GraphActions` 端口（`core/src/domain/ports/types.ts`）补 `getUpstreamVars(nodeId, expected?)`。editor 侧已实现（`editor/src/composables/graph-actions/view-commands.ts`），属端口类型补全、非数据契约变更；`nodes/src/ui/test/harness.ts` 的 mock actions 需补同名实现（用 `createVariableResolver` + 真 stores）。

## 实施阶段

### Phase 0：重建最小 Dify 风格基础组件（3 天）—— ✅ 已完成并 verify 全绿

按上游结构复刻以下基础组件，组件名保持多单词（`Panel*` 前缀避免与 `fields/` 的 `FieldRenderer`/`VarSelect` 撞名且满足 multi-word 规则）。forms 包按功能域分目录、每域一个收敛 barrel（外部只从域入口取，不深挖 `.vue` 路径）：`host/`（上下文）、`schema/`（formSchema 类型 + FormRenderer/FieldRenderer）、`fields/`（控件层）、`panel/`（面板套件 + `variable/` 变量控件族，对应上游 `_base/components`）、`components/`（仅跨域共享 SFC，如图标）：

1. `Field.vue` -> 改名为 `PanelField.vue`（避免 `vue/multi-word-component-names`）
   - props：`title`、`operations` slot、`required`、`tooltip`、`supportFold`、`inline`
   - 标题样式：大写、字号/字重与 Dify 一致；可用 `panel-fields.scss` 变量近似
2. `PanelTypeSelector.vue`
3. `PanelVarList.vue`：变量名输入 + `VarSelect` 引用选择 + 删除（对应上游 `_base` `VarList`，用于 end/code 等）
4. `PanelOutputVarList.vue`：编辑 `outputs` 字典（见上文「有序字典重建」约定）
5. `PanelInputVarList.vue`：对应上游 start 专属 `VarList`/`VarItem` —— `VarItem` 卡片行（`Variable02` 图标 + 变量名 + `·` label + 常态 `required`+类型图标 / hover 编辑+删除）+ 空态提示框。上游新增/编辑走 `ConfigVarModal`、删除走 `RemoveEffectVarConfirm`，体量属 app/configuration 域：**Phase 1 先用简化编辑**（行内展开或 `ElDialog`），完整模态框复刻记为偏差留待后续评估；注意它同时服务 `Start` 与 `StartPlaceholder`

另需画布侧小组件（放 `nodes/src/ui/`，非面板目录）：

- `VariableLabelInNode.vue`：节点图标（`BlockIcon`）+ 节点标题 + 变量名 + 变量类型图标，对应上游同名组件
- `InputVarTypeIcon` / `VarTypeIcon`：`InputVarType` / `VarType` → Lucide 图标映射表（上游是 Remix 图标，本地用 Lucide 近似）

仅实现上游已实现的功能：

- 不引入拖拽排序（Phase 1 之后再评估）
- 不引入 `filterVar`、`isSupportConstantValue` 等高级能力，先做最简版
- 类型选择器先用 Element Plus `ElSelect` 模拟 Dify 的下拉样式

### Phase 1：试点 Start / End / Code（4 天）—— ✅ 已完成并 verify 全绿

**画布 body（每个节点新增 `Body.vue`）**

- `start/Body.vue`
  - 接收 `id` / `data`
  - 遍历 `data.variables`，每行 pill（`h-6 rounded-md` 底色）：`Variable02` 等价图标 + 变量名（truncate）‖ `REQUIRED`（仅 `required` 时）+ `InputVarTypeIcon`
  - 空变量列表：与上游一致，不渲染 body（返回 null）
- `end/Body.vue`
  - 接收 `id` / `data`
  - 过滤 `outputs` 中 `value_selector.length > 0` 的项，**每项渲染一个 `VariableLabelInNode`**：按 `value_selector[0]` 在 `useGraphActions().getUpstreamVars(id)` 返回的分组里找节点标题，按 `value_selector[1]` 找变量类型；不显示 output 自身变量名
  - 无输出引用：返回 null
- `code/Body.vue`
  - 空实现，与 Dify 一致

**面板**

- `start/Panel.vue`（新建）：`PanelField`（+号 operation）+ `PanelInputVarList` + 只读内置变量条目 —— 上游的 `userinput.query`/`userinput.files` 对应本地 `sys.*`（`SYS_VARS`/`CHAT_SYS_VARS` 常量已有 `query`/`files`）：`sys.query` 仅 `AppMode.AdvancedChat` 显示，`sys.files` 恒显示且在 workflow 模式带 `LEGACY` 徽标，类型文本分别为 `String` / `Array[File]`。
  - 加了 `panel` loader 后 `panelLoaderOf` 优先于 `formSchemaOf`（见 `ui/panels/index.ts`），`startFormSchema` 对 Start 即失效，可顺手从 `start/index.ts` 与 `NODE_FORM_SCHEMAS` 移除；`InputVarsField` 仍服务 `StartPlaceholder`。
- `end/Panel.vue`：使用 `PanelField`（required）+ `PanelVarList`
- `code/Panel.vue`：
  - 输入变量区：`PanelField` + `PanelVarList`
  - 代码区：`ElInput type=textarea`，标题位放 `PanelTypeSelector`（与 Dify 一致）
  - 输出变量区：`PanelField`（required）+ `PanelOutputVarList`

同时更新 `BaseNode.vue`：

- 保留现有 header / description / handles
- 如果节点定义提供 `body` 组件（经 `getNodeBody` 解析），渲染该组件
- 没有 `body` 时继续用现有 `preview` 机制
- 不再用一个通用 `NodeBody.vue` 封装所有节点

更新相关 DOM 测试：

- `base-node.dom.test.ts`：Start/End 的断言改为各自 Body 的行结构（变量名 / required 标签 / 引用标签）；chips / `.base-node__empty` 断言保留给仍走 preview 的节点覆盖
- `panels.dom.test.ts` 按新组件结构调整
- `nodes/src/ui/test/harness.ts` 的 `createNodeGraphActions` 补 `getUpstreamVars` 实现

### Phase 2：简单节点批量迁移（按批确认）

从易到难，每批 3-5 个节点：

- 第二批：`answer`、`template-transform`、`assigner`、`variable-aggregator`
- 第三批：`http-request`、`knowledge-retrieval`、`knowledge-index`、`list-operator`
- 第四批：`llm`、`agent`、`agent-v2`

每个节点：

1. 先抓取其上游 `node.tsx` 和 `panel.tsx`
2. 在本地定义中增加 `body` 组件（画布里只放关键摘要）
3. 面板复用 `PanelField`、`ElDivider`(`__split`)、`PanelVarList`、`PanelOutputVarList` 等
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
- **不要** 修改 `core`、`dsl` 的节点数据契约（`outputs` 保序用「有序字典重建」而非新增 `outputKeyOrders` 字段）。端口类型可 additive 扩展（如 `GraphActions.getUpstreamVars`），不算数据契约变更。
- 已有的 `VarSelect`、`InputVarsField` 等应尽量复用，只在样式上向 Dify 靠拢。
- 画布 body 中只做展示，不做写操作；所有数据修改仍通过 `usePanelCommit` / `panel-host` 完成。
- 上游有而本地实现体量过大的能力（如 `ConfigVarModal`、`ReactSortable` 拖拽）先用简化实现并在计划中显式记录为偏差，不悄悄省略；本地常量已有对应物的（`sys.*` 内置变量）按本地命名实现。
