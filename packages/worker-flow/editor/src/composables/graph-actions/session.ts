/**
 * 改图编排入口。用户意图先经 domain 算出下一张图，再进 `apply()`：
 * 画布锁、Preview 收口、历史分类、注水、Click / 面板同步。
 *
 * 绕过它直接写 `workflow.nodes` 会丢掉其中若干环节。`selectId === undefined`
 * 是「改图但不重绑选中」：对齐、整理布局、手势外的 data 补丁走这条，菜单和
 * 选择器保持开着。传 `null` 才是明确清掉 Click。
 */
import { clickAfterRestore, resolveCopyTargets } from '@mg/worker-flow-core/domain/chrome'
import {
  persistLayers,
  presentGraph,
  withNestedScopePinned,
} from '@mg/worker-flow-core/domain/canvas'
import { classifyHistoryEvent } from '@mg/worker-flow-core/domain/history'
import type { HistoryTag } from '@mg/worker-flow-core/domain/history'
import { isContainerType, type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import type { HydrateOptions } from '@mg/worker-flow-editor/stores/workflow-meta/index'
import { useWorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'
import type { WorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import type { CanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import type { UiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import type { WorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'
import { useHistoryStore, type HistoryStore } from '@mg/worker-flow-editor/stores/history/index'
import {
  useValidationStore,
  type ValidationStore,
} from '@mg/worker-flow-editor/stores/validation/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { PersistentGraph, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import { createNodeId } from '@mg/worker-flow-core/utils/id'
import type { EditorReport } from '@mg/worker-flow-editor/stores/create-editor-environment'

/** Loop 必须同时预发终点 id；Iteration 没有终点。容器 Insert 缺 id 会被 domain 拒掉。 */
export function containerChildIds(type: BlockEnum, rules?: NodeRules) {
  if (!isContainerType(type, rules)) return {}
  return {
    startId: createNodeId(),
    endId: type === BlockEnum.Loop ? createNodeId() : undefined,
  }
}

export type GraphSessionDeps = {
  workflow?: WorkflowStore
  meta?: WorkflowMetaStore
  canvas?: CanvasStore
  ui?: UiStore
  history?: HistoryStore
  validation?: ValidationStore
  rules?: NodeRules
  report?: EditorReport
  redactSecrets?: boolean
}

export function useGraphSession(deps?: GraphSessionDeps) {
  const workflow = deps?.workflow ?? useWorkflowStore()
  const canvas = deps?.canvas ?? useCanvasStore()
  const ui = deps?.ui ?? useUiStore()
  const meta = deps?.meta ?? useWorkflowMetaStore()
  const history = deps?.history ?? useHistoryStore()
  const validation = deps?.validation ?? useValidationStore()
  const rules = deps?.rules
  const report = deps?.report
  const redactSecrets = deps?.redactSecrets ?? false

  function liveGraph(): WorkflowGraph {
    return { nodes: workflow.nodes, edges: workflow.edges, viewport: { ...workflow.viewport } }
  }

  /** 历史 / 导出读这一张：剥掉呈现态 lift。 */
  function currentGraph(): PersistentGraph {
    return persistLayers(liveGraph())
  }

  /** 只投影到画布，不打历史。拖拽抬层、点边高亮走这里。 */
  function showGraph(
    graph: WorkflowGraph,
    liftId: string | readonly string[] | null,
    dragId: string | null = null,
  ) {
    workflow.setGraph(withNestedScopePinned(presentGraph(graph, liftId, dragId), dragId))
  }

  /**
   * 撤销后 Click 仍独立：节点还在就留着，否则才回落到面板目标。
   * 不要把 Click 强行对齐到恢复后的框选。
   */
  function syncChromeAfterGraph(selectId?: string | null) {
    canvas.resetSelector()
    canvas.closeMenus()
    canvas.clearCandidate()
    if (selectId !== undefined) canvas.clickNode(selectId)
    else {
      canvas.clickNode(
        clickAfterRestore({
          clickedNodeId: canvas.clickedNodeId,
          liveNodeIds: workflow.nodes.map((node) => node.id),
          fallbackId: ui.selectedNodeId,
        }),
      )
    }
  }

  /**
   * 换文档入口。Click 可回落到面板；不要和 `apply(next, id)` 合成——
   * Insert 必须强制 Click = 新节点并关菜单。
   */
  function hydrateGraph(next: WorkflowGraph, options?: HydrateOptions) {
    meta.hydrateMeta(options)
    const selectId = options?.selectId ?? null
    ui.hydrateSelection(selectId, options?.openPanel ?? true)
    ui.requestApplyViewport()
    workflow.hydrateGraph(next, selectId)
    // 对齐 Dify initializeWorkflowHistory：换文档后历史栈重播种，不能 undo 回上一份。
    history.resetHistory()
    // 换文档立刻收敛徽标 / 检查清单，编辑路径仍走 300ms 防抖。
    validation.refresh()
    syncChromeAfterGraph(options?.selectId ?? ui.selectedNodeId)
  }

  /**
   * 提交下一张图。手势中若还开着 Preview，先 `commitPreview` 再打这条历史，
   * 避免打字和整图注水各写一条。
   */
  function apply(
    next: WorkflowGraph,
    selectId?: string | null,
    record = true,
    options?: { openPanel?: boolean; focus?: boolean } & Partial<HistoryTag>,
  ) {
    const started = report ? performance.now() : 0
    try {
      if (history.isPreviewing()) history.commitPreview(liveGraph())
      const live = liveGraph()
      // domain 辅助函数 noop 保引用；nodes/edges 引用都没变就是空编辑，不压栈。
      if (record && (live.nodes !== next.nodes || live.edges !== next.edges)) {
        const after = persistLayers(next)
        const tag = options?.event
          ? { event: options.event, meta: options.meta }
          : classifyHistoryEvent(persistLayers(live), after)
        history.saveStateToHistory(tag, after)
      }
      const liftId = selectId === undefined ? ui.selectedNodeId : selectId
      if (selectId === undefined) {
        // 改图但不重绑选中：不对齐 Click / 面板，也不关菜单。传 null 才是清掉 Click。
        showGraph(next, liftId)
        return
      }
      ui.hydrateSelection(selectId, options?.openPanel ?? true)
      workflow.applyGraph(next, selectId)
      canvas.clickNode(selectId)
      canvas.resetSelector()
      canvas.closeMenus()
      // Note 入图 focus:false，也要挡住落点那次 pane-click，否则默认选中立刻被清掉。
      if (selectId) ui.armPaneClickGuard()
      if (selectId && options?.focus !== false) ui.requestFocus(selectId)
    } finally {
      if (report) report({ kind: 'timing', name: 'apply', ms: performance.now() - started })
    }
  }

  function undo() {
    history.undo()
    syncChromeAfterGraph()
  }

  function redo() {
    history.redo()
    syncChromeAfterGraph()
  }

  function jumpHistory(delta: number) {
    if (!delta) return
    history.jumpHistory(delta)
    syncChromeAfterGraph()
  }

  function clearHistory() {
    history.resetHistory()
  }

  function boxedIds() {
    const ids: string[] = []
    for (const node of workflow.nodes) {
      if (node.selected) ids.push(node.id)
    }
    return ids
  }

  /** Copy / Delete 的入参。框选、菜单、Click、面板、选中边都带上，解析在 domain。 */
  function commandFocus() {
    const selectedEdgeIds: string[] = []
    for (const edge of workflow.edges) {
      if (edge.selected) selectedEdgeIds.push(edge.id)
    }
    return {
      boxedIds: boxedIds(),
      menuNodeId: canvas.nodeMenu?.nodeId ?? null,
      clickedNodeId: canvas.clickedNodeId,
      selectedNodeId: ui.selectedNodeId,
      selectedEdgeIds,
    }
  }

  function copyTargetIds() {
    return resolveCopyTargets(commandFocus())
  }

  return {
    workflow,
    canvas,
    ui,
    meta,
    history,
    rules,
    report,
    redactSecrets,
    liveGraph,
    currentGraph,
    showGraph,
    hydrateGraph,
    apply,
    undo,
    redo,
    jumpHistory,
    clearHistory,
    boxedIds,
    commandFocus,
    copyTargetIds,
  }
}

export type GraphSession = ReturnType<typeof useGraphSession>
