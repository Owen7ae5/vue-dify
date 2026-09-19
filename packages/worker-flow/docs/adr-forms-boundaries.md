# ADR: Forms 包边界与 PanelHost

## Status

Accepted（2026-09-12）

## Context

`@mg/worker-flow-forms` 曾同时承担字段 UI 与侧栏编排（`NodeInspector`、选中、假 draft），并依赖 `editor` / `nodes` store，形成 `forms ↔ editor ↔ nodes` 环依赖，无法被无 Pinia 的宿主复用。

## Decision

### 锁定

1. **即时写回（1A）**：字段变更立即 `updateNodeData` 写回图（历史策略由 editor 侧按 Dify 规则收口：仅 title/desc/Note 非文本记历史）；`nodeConfig` 的 draft/`dirty`/`saveDraft` 不当数据源（已废弃「草稿 → Save → 回图」目标）。
2. **双路径面板（2B）**：复杂节点保留自定义 `Panel.vue`；简单节点渐进只靠 `formSchema` + `SchemaDrivenPanel`。

### forms 允许清单

- `PanelShell`
- 字段控件（Text / Number / Select / Var* / FieldIssue / InputVars / …）
- `FormRenderer` / `FieldRenderer`（+ 字段注册表）
- `panel-fields.scss`
- `PanelHostKey` + `usePanelHost()`（纯 inject 契约）
- `FormSchema` 类型 re-export（来自 `@mg/worker-flow-core`）

### forms 禁止清单

- `NodeInspector` / `NodeConfigPanel`（→ editor）
- 选中态、`panelOpen`、`heldId`（→ editor chrome + Inspector）
- draft / `nodeConfig` 开合（→ editor；且按 1A 收缩）
- `ErrorStrategyFields`（→ editor inspector chrome）
- store 绑定的 `SchemaPanel`（→ nodes `SchemaDrivenPanel`）
- 任何 `useCanvasStore` / `useUiStore` / `useWorkflowStore` / `useNodeConfigStore` / `useValidationStore`
- 依赖 `@mg/worker-flow-editor` / `@mg/worker-flow-nodes`

### PanelHost

forms 定义契约，editor（或其他宿主）`provide`：

```ts
type PanelHost = {
  nodeId: Ref<string | null>
  data: Ref<Record<string, unknown> | null>
  commit: (patch: Record<string, unknown>) => void
  getUpstreamVars: () => NodeOutPutVar[]
  issuesOfField: (field: string) => string[]
}
```

### 包依赖（终态）

| 包     | 允许                                            | 禁止                      |
| ------ | ----------------------------------------------- | ------------------------- |
| forms  | core + Vue / Element Plus peers                 | editor、nodes、dsl、store |
| nodes  | core、forms、inject 端口（`core/domain/ports`） | editor                    |
| editor | core、forms、nodes、dsl；画布在 `src/canvas/`   | —                         |

> **2026-09-13 更新：** 节点壳 chrome（`BaseNode` / `NoteToolbar` 等）已下沉到 `nodes/ui`，
> 图命令经 `GraphActions` / `NodeChromeFactory` inject；`nodes → editor` 环已拆除。
> `@mg/worker-flow-canvas` 包已删除，画布并入 `editor/src/canvas/`。

## Consequences

- forms 可在无 editor / 无 Pinia 宿主中 `provide(PanelHost)` + `FormRenderer` 复用。
- 自定义 Panel 与字段只通过 host 或 props 读写，不再直连 store。
- 简单节点 schema 化降低 Panel 样板，但不替代 PanelHost 边界。
