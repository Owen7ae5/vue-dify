# ADR: 面板 kit 边界与 PanelHost

## Status

Accepted（2026-09-12）

## Context

`@mg/worker-flow-forms` 曾同时承担字段 UI 与侧栏编排（`NodeInspector`、选中、假 draft），并依赖 `editor` / `nodes` store，形成 `forms ↔ editor ↔ nodes` 环依赖，无法被无 Pinia 的宿主复用。

2026-09-21：forms 包并进 `nodes/src/ui/_base/`（对标 Dify `nodes/_base/components`）。kit 仍禁止依赖 editor store；契约文件改住在 nodes。

## Decision

### 锁定

1. **即时写回（1A）**：字段变更立即 `updateNodeData` 写回图（历史策略由 editor 侧按 Dify 规则收口：仅 title/desc/Note 非文本记历史）；`nodeConfig` 的 draft/`dirty`/`saveDraft` 不当数据源（已废弃「草稿 → Save → 回图」目标）。
2. **自定义 Panel 为主（2B 降级）**：内置节点有 `Panel.vue` 的不再挂 `NODE_FORM_SCHEMAS` 兜底。7 个 schema-only 节点暂留 `formSchema` + `SchemaDrivenPanel`（Dify 偏差），不扩展 `FormRenderer` / `FieldRenderer`。

### kit 允许清单（`nodes/src/ui/_base`）

按目录各管一块，消费方从对应 barrel 取，不深挖 `.vue`：

| 目录        | 职责                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------- |
| `host/`     | `PanelHost` inject + `usePanelCommit`                                                       |
| `panel/`    | 壳与分节：`PanelShell` / `PanelField` / `EditorFrame` / `PanelTypeSelector` / `fields.scss` |
| `variable/` | 变量列表：`PanelVarList` / `PanelInputVarList` / `PanelOutputVarList` 及 Dialog             |
| `controls/` | 原子输入：Text / Number / Select / Var* / `FieldIssue`                                      |
| `schema/`   | `FormRenderer` / `FieldRenderer` / 字段注册表（仅 schema-only 节点）                        |
| `icons/`    | `InputVarTypeIcon` / `VarTypeIcon`                                                          |

- `FormSchema` 类型 re-export（来自 `@mg/worker-flow-core`）

### kit 禁止清单

- `NodeInspector` / `NodeConfigPanel`（→ editor）
- 选中态、`panelOpen`、`heldId`（→ editor chrome + Inspector）
- draft / `nodeConfig` 开合（→ editor；且按 1A 收缩）
- `ErrorStrategyFields`（→ editor inspector chrome）
- store 绑定的 `SchemaPanel`（→ nodes `SchemaDrivenPanel`）
- 任何 `useCanvasStore` / `useUiStore` / `useWorkflowStore` / `useNodeConfigStore` / `useValidationStore`
- 依赖 `@mg/worker-flow-editor`
- 从 `nodes/src/index.ts` 再导出任何 `.vue` kit（会污染逻辑测试）

### PanelHost

kit 定义契约，editor（或其他宿主）`provide`：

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

| 包     | 允许                                                        | 禁止          |
| ------ | ----------------------------------------------------------- | ------------- |
| nodes  | core、inject 端口（`core/domain/ports`）；kit 在 `ui/_base` | editor、store |
| editor | core、nodes、dsl；画布在 `src/canvas/`                      | —             |

> **2026-09-13 更新：** 节点壳 chrome（`BaseNode` / `NoteToolbar` 等）已下沉到 `nodes/ui`，
> 图命令经 `GraphActions` / `NodeChromeFactory` inject；`nodes → editor` 环已拆除。
> `@mg/worker-flow-canvas` 包已删除，画布并入 `editor/src/canvas/`。
>
> **2026-09-21 更新：** `@mg/worker-flow-forms` 包已删除，kit 并入 `nodes/src/ui/_base/`。

## Consequences

- kit 可在无 editor / 无 Pinia 宿主中 `provide(PanelHost)` 复用。
- 自定义 Panel 与字段只通过 host 或 props 读写，不再直连 store。
- schema 驱动只覆盖 7 个尚无手写 Panel 的节点，不是内置面板策略。
