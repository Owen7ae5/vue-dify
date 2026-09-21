# ADR: 显式化 NodeRules 依赖

## 现状

`packages/worker-flow/core/src/domain/node-rules.ts` 使用模块级可变状态 `let rules` + `bindNodeRules()`。生产和测试通过 `beforeEach` 重置，隐藏了全局耦合：

- 任何 core 函数都能在无参数的情况下调用 `getNodeKind(...)`，调用者不知道它依赖已 bind 的规则。
- 同一进程里并行跑多组测试时，`bindNodeRules` 的切换顺序容易泄漏（当前靠测试串行化解决）。

## 目标

- 保持 core 零框架，不引入 Vue/Pinia/AsyncLocalStorage。
- 让 `NodeRules` 变成显式依赖或注入值，而不是隐藏全局。
- 不破坏现有 API，避免一次性 45 个调用站点的大改写。

## 可选方案

### A. 线程/动态作用域

用 Node `AsyncLocalStorage` 或 zone.js 做隐式作用域。core 包需要框架/平台支持，违反零框架原则。否决。

### B. 把 rules 作为每个 domain 函数的必传参数

`getNodeKind(type, rules)`。最显式，但要改动 45+ 个调用点；更深层的问题是很多核心函数（如 `connectNodes`）内部再调用 `isContainerType`，需要把它们也改成 `connectNodes(graph, connection, rules)`，扩散到所有 graph/canvas 函数。

可以作为终态，但不应一次改完。

### C. 可选的显式 rules 参数 + 全局 fallback（推荐）

在所有 `node-rules.ts` 导出的帮助函数上增加可选的 `rules?: NodeRules` 参数：

```ts
export function opensConfigPanel(type: BlockEnum, rules?: NodeRules) {
  const kind = getNodeKind(type, rules)
  return kind === 'base' || kind === 'container'
}
```

- 内部 `requireRules(rules)` 优先使用显式传入的 rules，否则回退到 `globalRules`。
- 现有调用点保持行为不变。
- 测试和新的无全局代码可以直接传 stub，不再依赖 `bindNodeRules`。
- 这是“显式化”的第一步：先让 seam 可用，再渐进把调用点从全局切换到显式注入。

## 决定

采用方案 C。`node-rules.ts` 中每个帮助函数已支持 `rules?` 参数（已落地），并新增测试验证显式 rules 可覆盖全局 bind。

## 已落地步骤

1. `packages/worker-flow/nodes/src/index.ts` 导出 `productionNodeRules` 实例。
2. `packages/worker-flow/editor/src/composables/createEditorPorts.ts` 把 `productionNodeRules` 作为 `rules` 注入到 `GraphSession`。
3. `packages/worker-flow/editor/src/composables/graph-actions/session.ts` 的 `GraphSession` 暴露 `rules: NodeRules | undefined`，`containerChildIds(type, rules?)` 优先使用显式 rules。
4. `packages/worker-flow/editor/src/composables/graph-actions/graph-mutations.ts` 通过 `session.rules` 调用以下核心 API：
   - `insertNode` / `removeNode` / `promoteNodeType`
   - `connectNodes`
   - `fitParentContainer`
   - `organizeLayout`
5. `core` 中以下函数已加可选 `rules?` 参数并透传内部调用：
   - `packages/worker-flow/core/src/domain/graph/edit.ts`（`insertNode` / `removeNode` / `pasteNode` / `changeNodeType` / `promoteNodeType` 及内部 helper）
   - `packages/worker-flow/core/src/domain/graph/connect.ts`（`canAddNextFrom` / `canAddPrevTo` / `canConnect` / `connectNodes`）
   - `packages/worker-flow/core/src/domain/container/index.ts`（`fitParentContainer` / `fitContainerInGraph` / `createContainerBundle` / `containerMembership*` / `growContainerToFit`）
   - `packages/worker-flow/core/src/domain/canvas/layout.ts`（`nodeOccupiedWidth` / `nodeOccupiedHeight` / `insertedNodeSize` / `findFreePosition` / `layoutForEdgeInsert` / `nodeBox` 等）
   - `packages/worker-flow/core/src/domain/canvas/organize.ts`（`organizeLayout` 及内部 `layoutLayered` / `layoutChildren` / `withMeasuredSize` / `isNote` / `handleOrder` / `outgoingBySource`）
   - `packages/worker-flow/core/src/domain/graph/align.ts`（`alignNodes` / `distributeNodes` 及内部 `boxOf`）
   - `packages/worker-flow/core/src/domain/validation/GraphValidator.ts`（`validateGraph` / `validateGraphStructure`）
   - `packages/worker-flow/core/src/domain/validation/NodeValidator.ts`（`validateNode`）
   - `packages/worker-flow/core/src/domain/variable/graph-variables.ts`（`getUpstreamVars` / `getAvailableVariables`）
   - `packages/worker-flow/core/src/domain/variable/VariableResolver.ts`（`resolveUpstreamVars` / `resolveUpstreamVarsOfType` / `createVariableResolver`）
   - `packages/worker-flow/dsl/src/import.ts`（`parseDsl` / `parseDslDocument` / `asNodeData` / `asNode` / `asEdge`）
6. 新增/更新测试：
   - `packages/worker-flow/core/src/domain/__tests__/graph/rules-explicit.test.ts`，验证显式 rules 可覆盖全局 bind（insert 容器判定、remove 保护、connect source/target、promote 默认数据）。
   - `packages/worker-flow/core/src/domain/__tests__/rules-explicit-integration.test.ts`，验证显式 rules 可覆盖全局 bind（validation entry/end、validateNode、getAvailableVariables、parseDsl 类型与容器）。
7. `packages/worker-flow/editor/src/stores/validation/store.ts` 与 `createEditorEnvironment` 已接受 `rules`，`provideEditorStores` 注入 `productionNodeRules`。`
8. `packages/worker-flow/editor/src/composables/graph-actions/view-commands.ts` 与 `useAvailableVariables` 使用 `session.rules` 解析变量。
9. `packages/worker-flow/editor/src/composables/graph-actions/io.ts` 导入 DSL 时透传 `session.rules`。
10. `packages/worker-flow/nodes/src/ui/_base/host/panel-host.ts` 的 `PanelHost` 契约新增可选 `rules?: NodeRules`。
11. `packages/worker-flow/editor/src/composables/createEditorPanelHost.ts` 从 `useGraphActions().rules` 读取 `rules` 并写入 `PanelHost`。
12. 字段组件与节点面板已改为 `createVariableResolver(host?.rules)`：
    - `packages/worker-flow/nodes/src/ui/_base/fields/components/VarPicker.vue`
    - `packages/worker-flow/nodes/src/ui/_base/fields/components/VarSelect.vue`
    - `packages/worker-flow/nodes/src/ui/_base/fields/components/VariableInput.vue`
    - `packages/worker-flow/nodes/src/ui/_base/schema/FieldRenderer.vue`
    - `packages/worker-flow/nodes/src/definitions/end/Panel.vue`
13. 新增测试：
    - `packages/worker-flow/nodes/src/ui/_base/__tests__/panel-host-rules.dom.test.ts`，验证 `VarPicker` 通过 `PanelHost.rules` 解析上游变量。
    - `packages/worker-flow/core/src/domain/__tests__/rules-explicit-integration.test.ts` 新增 `createVariableResolver` 显式 rules 用例。
14. 保留 `bindNodeRules` 作为少数未迁移调用点（如 core 既有测试）的兼容回退。

## 后续迁移路径

1. 新写或改动的 core 函数，优先使用显式 `rules`；
2. 当所有 core 调用点（如 `CandidateNode.vue`、`BaseNode.vue`、`NodeInspector.vue` 等仍使用无参 node-rules helper 的组件）迁移到显式 rules 后，再讨论是否把 `bindNodeRules` 标记为 deprecated 并删除。
