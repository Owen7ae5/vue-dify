import {
  clickAfterRemove,
  ClickAfterRemove,
  resolveRemoveTargets,
} from '@mg/worker-flow-core/domain/chrome'
import { fitParentContainer } from '@mg/worker-flow-core/domain/container'
import { organizeLayout } from '@mg/worker-flow-core/domain/canvas'
import type { LayoutDirection } from '@mg/worker-flow-core/domain/canvas'
import {
  alignNodes,
  connectNodes,
  distributeNodes,
  insertNode,
  isNoopDataPatch,
  markEdgeSelected,
  patchNodeData,
  promoteNodeType,
  removeEdge,
  removeNode,
} from '@mg/worker-flow-core/domain/graph'
import type {
  AlignKind,
  DistributeKind,
  GraphConnection,
  InsertAt,
  InsertNodeInput,
} from '@mg/worker-flow-core/domain/graph'
import { classifyDataPatch, HistoryEvent } from '@mg/worker-flow-core/domain/history'
import type {
  NodeDataPatch,
  WorkflowGraph,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { createNodeId } from '@mg/worker-flow-core/utils/id'
import { allowsGraphEdit } from '@mg/worker-flow-core/domain/chrome'
import { containerChildIds, type GraphSession } from './session'

function assertNodeType(
  id: string,
  expect: BlockEnum | readonly BlockEnum[] | undefined,
  liveGraph: () => WorkflowGraph,
) {
  if (!expect) return
  if (import.meta.env.DEV) {
    const allowed = typeof expect === 'string' ? [expect] : (expect as BlockEnum[])
    const actual = liveGraph().nodes.find((node) => node.id === id)?.data.type
    if (!allowed.some((type) => type === actual)) {
      throw new Error(
        `updateNodeData 类型不匹配：期望 ${allowed.join(' | ')}，` +
          `实际 ${actual ?? '(节点不存在)'}（id=${id}）`,
      )
    }
  }
}

/**
 * 直接改图的命令：节点/边结构、数据补丁、布局。
 */
export function createGraphMutations(session: GraphSession) {
  const {
    workflow,
    canvas,
    ui,
    meta,
    history,
    liveGraph,
    showGraph,
    apply,
    boxedIds,
    commandFocus,
    rules,
  } = session

  function canEdit() {
    return allowsGraphEdit(ui.capabilities)
  }

  /** 选择器选中类型后的落点。`on-pane` 转 candidate，其余立刻 `insertNode` + `apply`。 */
  function place(
    at: InsertAt,
    type: BlockEnum,
    extras?: {
      sourceId?: string
      sourceHandle?: string
      targetId?: string
      targetHandle?: string
      edgeId?: string
      nodeId?: string
    },
  ) {
    if (!ui.capabilities.createNodes) return
    if (at === 'on-pane') {
      startCandidate(type)
      return
    }
    const sel = canvas.selector
    const ids = containerChildIds(type, rules)
    const mode = meta.appMode
    let input: InsertNodeInput
    if (at === 'after') {
      const sourceId = extras?.sourceId ?? sel.sourceId
      const sourceHandle = extras?.sourceId
        ? (extras.sourceHandle ?? 'source')
        : (extras?.sourceHandle ?? sel.sourceHandle)
      input = {
        at,
        type,
        sourceId,
        sourceHandle,
        nodeId: createNodeId(),
        mode,
        ...ids,
      }
    } else if (at === 'before') {
      const targetId = extras?.targetId ?? sel.targetId
      const targetHandle = extras?.targetId
        ? (extras.targetHandle ?? 'target')
        : (extras?.targetHandle ?? sel.targetHandle)
      input = {
        at,
        type,
        targetId,
        targetHandle,
        nodeId: createNodeId(),
        mode,
        ...ids,
      }
    } else if (at === 'on-edge') {
      input = {
        at,
        type,
        edgeId: extras?.edgeId ?? sel.edgeId,
        nodeId: createNodeId(),
        mode,
        ...ids,
      }
    } else {
      const nodeId = extras?.nodeId ?? sel.sourceId
      input = { at: 'replace', type, nodeId, mode }
    }
    const result = insertNode(liveGraph(), input, rules)
    canvas.closeSelector()
    if (!result.nodeId) return
    apply(result.graph, at === 'replace' ? input.nodeId : result.nodeId)
  }

  function addNodeAfter(type: BlockEnum, sourceId?: string, sourceHandle?: string) {
    place('after', type, { sourceId, sourceHandle })
  }

  function addNodeBefore(type: BlockEnum, targetId?: string, targetHandle?: string) {
    place('before', type, { targetId, targetHandle })
  }

  function insertOnEdge(type: BlockEnum, edgeId?: string) {
    place('on-edge', type, { edgeId })
  }

  /**
   * Delete 打谁由 `resolveRemoveTargets` 决定。删完若 Click 还在，`apply(next)` 保留它；
   * 否则 `apply(next, null)` 清掉，不要把面板目标误当成 Click。
   */
  function removeSelected() {
    if (!canEdit()) return
    const { nodeIds, edgeIds } = resolveRemoveTargets(commandFocus())
    if (!nodeIds.length && !edgeIds.length) return
    let next = liveGraph()
    const beforeNodes = next.nodes.length
    const beforeEdges = next.edges.length
    for (const id of nodeIds) next = removeNode(next, id, rules)
    for (const id of edgeIds) next = removeEdge(next, id)
    if (next.nodes.length === beforeNodes && next.edges.length === beforeEdges) {
      return
    }
    if (clickAfterRemove(canvas.clickedNodeId, nodeIds) === ClickAfterRemove.preserve) {
      apply(next)
      return
    }
    apply(next, null)
  }

  /** 空白处真正入图。Note 选中但不开放面板；普通节点 `selectId: null`，避免刚放下就弹出侧栏挡住继续摆放。 */
  function addNodeAt(type: BlockEnum, position?: { x: number; y: number }) {
    if (!ui.capabilities.createNodes) return
    const at = position ?? canvas.pointer
    if (!at) return
    const result = insertNode(
      liveGraph(),
      {
        at: 'on-pane',
        type,
        position: at,
        nodeId: createNodeId(),
        mode: meta.appMode,
        ...containerChildIds(type, rules),
      },
      rules,
    )
    canvas.clearCandidate()
    canvas.closeSelector()
    if (!result.nodeId) return
    const selectNote = type === BlockEnum.Note
    apply(result.graph, selectNote ? result.nodeId : null, true, {
      openPanel: false,
      focus: false,
    })
  }

  function addNoteAt(position: { x: number; y: number }) {
    addNodeAt(BlockEnum.Note, position)
  }

  function replaceNode(type: BlockEnum, nodeId?: string) {
    place('replace', type, { nodeId })
  }

  function promoteNode(id: string, type: BlockEnum, keep: Record<string, unknown> = {}) {
    if (!canEdit()) return
    apply(promoteNodeType(liveGraph(), id, type, keep, rules), id)
  }

  function startCandidate(type: BlockEnum, position?: { x: number; y: number }) {
    if (!ui.capabilities.createNodes) return
    if (type === BlockEnum.Note) {
      ui.selectNode(ui.selectedNodeId, { openPanel: false })
    }
    canvas.startCandidate(type, position)
  }

  function cancelCandidate() {
    canvas.clearCandidate()
  }

  function addConnectedEdge(connection: GraphConnection) {
    if (!ui.capabilities.nodesConnectable) return
    const next = connectNodes(liveGraph(), connection, rules)
    if (next.edges.length === workflow.edges.length) return
    apply(next)
  }

  /** 点连线只改边的 selected，lift 仍用当前 Click，不拆节点选中。 */
  function selectEdge(edgeId: string) {
    const current = liveGraph()
    if (!current.edges.some((edge) => edge.id === edgeId)) return
    canvas.closeMenus()
    canvas.closeSelector()
    showGraph(markEdgeSelected(current, edgeId), canvas.clickedNodeId)
  }

  /**
   * `expect` 传入时会在 dev 期校验目标节点的实际 type，不匹配即抛错。传数组表示
   * 「这几种类型都算匹配」，供一个面板服务多种节点的情况使用。
   *
   * 历史策略对齐 Dify：配置字段不进历史，只记 title / desc / Note 非文本变更；
   * Note 正文经 previewNodeData 写回，由 Lexical 自带 undo 管。
   */
  function updateNodeData<K extends BlockEnum>(
    id: string,
    patch: NodeDataPatch<K>,
    expect?: K | readonly K[],
  ) {
    assertNodeType(id, expect, liveGraph)
    const node = workflow.nodes.find((item) => item.id === id)
    if (!node) return
    if (history.isPreviewing()) {
      if (isNoopDataPatch(node.data, patch)) return
      workflow.mutateNodeInPlace(id, {
        data: { ...node.data, ...patch } as WorkflowNode['data'],
      })
      return
    }
    const tag = classifyDataPatch(node, patch)
    apply(
      fitParentContainer(patchNodeData(liveGraph(), id, patch), id, rules),
      undefined,
      tag !== null,
      tag ?? undefined,
    )
  }

  /** 量高回写后撑开父盒。就地补丁，避免 ResizeObserver 触发整表重投。 */
  function syncParentContainer(id: string) {
    const current = liveGraph()
    const next = fitParentContainer(current, id, rules)
    if (next === current) return
    const parentId = current.nodes.find((item) => item.id === id)?.parentNode
    if (!parentId) return
    const grown = next.nodes.find((item) => item.id === parentId)
    if (!grown) return
    workflow.mutateNodeInPlace(parentId, {
      width: grown.width,
      height: grown.height,
      style: grown.style,
    })
  }

  function alignSelected(kind: AlignKind) {
    if (!canEdit()) return
    const current = liveGraph()
    const next = alignNodes(current, boxedIds(), kind, rules)
    if (next === current) return
    apply(next)
  }

  function distributeSelected(kind: DistributeKind) {
    if (!canEdit()) return
    const current = liveGraph()
    const next = distributeNodes(current, boxedIds(), kind, rules)
    if (next === current) return
    apply(next)
  }

  function organizeNodes(direction: LayoutDirection = 'horizontal') {
    if (!ui.capabilities.organizeLayout) return
    canvas.resetSelector()
    canvas.closeMenus()
    canvas.clearCandidate()
    const current = liveGraph()
    const next = organizeLayout(current, direction, rules)
    if (next !== current) {
      apply(next, undefined, true, { event: HistoryEvent.LayoutOrganize })
    }
    ui.requestFitView()
    return next !== current
  }

  return {
    place,
    addNodeAfter,
    addNodeBefore,
    insertOnEdge,
    removeSelected,
    addNodeAt,
    addNoteAt,
    replaceNode,
    promoteNode,
    startCandidate,
    cancelCandidate,
    addConnectedEdge,
    selectEdge,
    updateNodeData,
    syncParentContainer,
    alignSelected,
    distributeSelected,
    organizeNodes,
  }
}
