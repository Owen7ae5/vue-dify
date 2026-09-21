# 领域词汇

本仓库复刻 Dify 工作流**编辑器**，不包含运行时。业务只应依赖 `@mg/worker-flow-editor`。

## 包

| 包       | 职责                                                     |
| -------- | -------------------------------------------------------- |
| `core`   | 零框架 domain：图编辑、校验、变量、历史、布局            |
| `dsl`    | Dify YAML 解析 / 序列化 / 迁移                           |
| `nodes`  | 节点注册表、侧栏 Panel、画布外壳、注释 Lexical、面板 kit |
| `editor` | stores、画布壳、chrome、快捷键、对外入口                 |

依赖方向：`editor → nodes / dsl / core`，`nodes → core`，`dsl → core`。`nodes` 对 dsl 只在测试 harness。原 `canvas` 包已并入 `editor/src/canvas/`，原 `forms` 包已并入 `nodes/src/ui/_base/`。ADR 见 `packages/worker-flow/docs/adr.md`。

stores 不是 Pinia：`provideEditorStores()` 按编辑器树 provide/inject（`useContext`），多实例各自隔离（见 `packages/worker-flow/docs/adr-editor-stores-use-context.md`）。

## Graph / Insert

- **Graph**：节点 + 边 + 视口。改图只走 `apply` / Preview，组件不直写 store。
- **Insert**：在已有连线上插入节点，或在某节点前后添加。容器节点会同时创建内部锚点。
- **Anchor**：`iteration-start` / `loop-start` / `loop-end`，随容器自动创建，不进 palette，不打开侧栏。

## Node registry

每种类型一个目录。`defineNode` 收窄该类型的 `defaults` / `validate` / `preview` / `panel`。`kind` 决定画布外壳：`base` / `container` / `anchor` / `note` / `unknown`。

手册 32 种节点都有本地实现（schema + Panel + DSL 往返）。`unknown` 只留给手册以外的插件 type。DSL 信封是 `0.7.0`。

## 侧栏

有 `panel` 的节点选中后打开配置栏。`note` 就地 Lexical 编辑，不打开侧栏。校验结果进 Issues 检查清单。

模型 / 工具 / 知识库名单由业务注入：`WorkflowOptionHost`（`provideWorkflowOptionHost` / `useWorkflowOptionHost`，按编辑器树注入），编辑器只存选中值。

## 验证

改代码后必须跑完，全部绿才能收工。`pnpm verify` 含 format + lint + typecheck + test，是提交前门禁。

- [ ] `pnpm format:check`
- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm test`
- [ ] `pnpm verify` 全绿
