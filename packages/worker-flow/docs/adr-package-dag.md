# ADR: worker-flow 包依赖 DAG

## Status

Accepted（2026-09-13）

## Context

`editor ↔ canvas`、`editor ↔ nodes` 形成包环：canvas 倒挂 editor stores/canvas，nodes 壳组件直连 editor。假边界拖慢独立测试与发布，且与 PanelHost 边界不一致。

## Decision

### 终态 DAG

```text
playground → editor → nodes → core
                 ↘ dsl → core
                 ↘ core
```

- **删除** `@mg/worker-flow-canvas`；画布为 `editor/src/canvas/` 目录，不是包。
- **删除** `@mg/worker-flow-forms`；面板 kit 为 `nodes/src/ui/_base/` 目录，不是包。
- **禁止** `nodes → editor`。
- **不新增** `workflow-stores` / 本次不抽 `workflow-runtime`。

### 端口（`core/domain/ports`）

编辑态契约只含类型与 `Symbol.for` key，无 Vue 实现：

| Key                  | 用途                                    |
| -------------------- | --------------------------------------- |
| `GraphActions`       | 选中 / Preview / promote / 菜单等图命令 |
| `NodeChromeFactory`  | 节点壳 Click / + / 读图助手             |
| `NodeValidationApi`  | `badgeOf`                               |
| `EditorChromeUi`     | flashNotice / isDark / closeMenus       |
| `WorkflowOptionHost` | 模型/工具/知识库名单                    |

editor 的 `WorkflowConfigProvider`（或等价 provide 根）**provide 实现**；nodes 只 `inject`。

### 为何砍 canvas 包

外部消费者几乎只有 editor 再导出；画布强绑 stores/canvas/ui 与 hotkeys。物理包按依赖方向拆，逻辑分层用目录。

### 为何砍 forms 包（2026-09-21）

与砍 canvas 同一条：谁几乎只有一个生产消费者，就并进那个消费者。forms 的生产调用方几乎全是 `nodes/definitions/*/Panel.vue`，并进 `nodes/src/ui/_base/`。不并进 editor：`nodes/src/index.ts` 故意不 import `./ui`，否则逻辑测试会拖进 Vue SFC。

## Consequences

- nodes 生产依赖：`core` + inject 端口。dsl 只在测试 harness（`devDependencies`）。
- 以后 `workflow-runtime`：`editor → runtime → core`；跑态另开端口，不塞进本次编辑端口。
- 禁边由 eslint `import-x/no-restricted-paths` + `tests/architecture.test.ts` 锁死。
