# ADR: Editor stores via useContext (provide/inject)

## Status

Accepted — 2026-09-11；修订 2026-09-12（theme scoped to `.wf-theme`；宿主只传 theme）

## Context

Pinia `defineStore` with fixed ids made every `WorkflowEditor` share one workflow/canvas/ui/history instance. Host apps that mount multiple canvases (or a header sibling plus canvas) collided on selection, graph, and history.

## Decision

1. Each store domain lives under `stores/<name>/{store.ts,index.type.ts,index.ts}`.
2. Runtime uses `use-context.ts` pairs: `useProvideXxxStore` / `useXxxStore`, keys via `Symbol.for('mg.wf.*')`.
3. Instances are `reactive(...)` so call sites keep Pinia-like auto-unwrap (no `storeToRefs`).
4. `provideEditorStores()` / `ensureEditorStores()` wire the editor tree，**含 theme store**（每树一份）。画布根 `wf-theme` + `:class="{ dark: isDark }"`；**不写 `:root` / `html.dark`**。
5. 工作流外观：唯一声明式入口是 `<WorkflowConfigProvider v-model:theme>`（或 `:theme`），子组件通过 `useWorkflowTheme().setTheme` 切换时会向宿主 emit `update:theme`。宿主在 `@update:theme` 中决定如何同步自己的根（如 `html.dark` / `localStorage`）。`applyTheme` / `resolveInitialTheme` 仅作为宿主可选 helper 保留。
6. `WorkflowOptionHost` 按编辑器树 provide（`host` prop / `provideWorkflowOptionHost`）；禁止 `app.provide` 一份给多实例共用。
7. `active-editor-stores` 已完全移除；生产与测试均只依赖 provide / inject 或显式传入的 store 实例。
8. Drop Pinia as a runtime peer。

## Consequences

- Multiple editors isolate graph / chrome / theme store / host when each tree provides its own stores。
- Sibling chrome must `provideEditorStores()` above header + canvas；hooks 不能与 provide 同 setup。
- Token 在 `.wf-theme` / `.wf-layer-popper`；传送浮层用 `layerPopperClass(isDark)`，不跟宿主 `:root`。
