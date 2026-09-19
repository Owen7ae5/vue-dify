/**
 * 剪贴板。拷贝必须带上容器子孙，否则粘贴只剩空壳。
 * 粘贴按嵌套深度先父后子、重发 id，顶层根 `withNextStack`；还在 clip 里的子节点
 * 保持相对坐标，不要再加偏移，否则内部图会散开。
 */
import {
  CONTAINER_CHILD_EXTENT,
  CUSTOM_EDGE,
  CUSTOM_NODE,
  DSL_VERSION,
} from '@mg/worker-flow-core/constants/workflow'
import {
  canDuplicateNode,
  canPasteCopiedNode,
  containerMembershipInGraph,
  containerStartNodeId,
  edgeContainerFlags,
  fitContainerInGraph,
  withDescendantIds,
} from '@mg/worker-flow-core/domain/container/index'
import { persistLayers, withNextStack } from '@mg/worker-flow-core/domain/canvas/layers'
import { cloneGraph, cloneData } from '@mg/worker-flow-core/domain/graph/core'
import { findFreeGroupOffset } from '@mg/worker-flow-core/domain/canvas/layout'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  CommonNodeType,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  XYPosition,
} from '@mg/worker-flow-core/types/workflow'
import { createEdgeId } from '@mg/worker-flow-core/utils/id'

/** 框选快照：可复制的根 + 子孙 + 两端都在集合里的边。Start / 锚点进不来。 */
export function snapshotSelection(nodes: WorkflowNode[], edges: WorkflowEdge[]): WorkflowGraph {
  const selected = nodes.filter((node) => node.selected && canDuplicateNode(node))
  const wanted = withDescendantIds(
    nodes,
    selected.map((node) => node.id),
  )
  return {
    nodes: nodes.filter((node) => wanted.has(node.id)),
    edges: edges.filter((edge) => wanted.has(edge.source) && wanted.has(edge.target)),
  }
}

/** 按 id 拷贝。根不可复制则整段失败；可复制的根会带上子孙。 */
export function copyNodes(graph: WorkflowGraph, ids: string[]): WorkflowGraph | null {
  const roots: string[] = []
  for (const id of ids) {
    const node = graph.nodes.find((item) => item.id === id)
    if (node && canDuplicateNode(node)) roots.push(id)
  }
  if (!roots.length) return null
  const wanted = withDescendantIds(graph.nodes, roots)
  const nodes = graph.nodes.filter((node) => wanted.has(node.id))
  if (!nodes.length) return null
  const nodeIds = new Set(nodes.map((node) => node.id))
  return cloneGraph({
    nodes: nodes.map((node) => ({ ...node, selected: false })),
    edges: graph.edges.filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target)),
  })
}

export const WORKFLOW_CLIPBOARD_KIND = 'dify-workflow-clipboard'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function clipboardNode(value: unknown): WorkflowNode | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !isRecord(value.data) ||
    !isRecord(value.position)
  ) {
    return null
  }
  const x = Number(value.position.x)
  const y = Number(value.position.y)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  const parentNode =
    typeof value.parentNode === 'string'
      ? value.parentNode
      : typeof value.parentId === 'string'
        ? value.parentId
        : undefined
  return {
    id: value.id,
    type: CUSTOM_NODE,
    position: { x, y },
    selected: false,
    width: typeof value.width === 'number' ? value.width : undefined,
    height: typeof value.height === 'number' ? value.height : undefined,
    parentNode,
    extent: parentNode ? CONTAINER_CHILD_EXTENT : undefined,
    stack: typeof value.stack === 'number' ? value.stack : undefined,
    zIndex: typeof value.zIndex === 'number' ? value.zIndex : undefined,
    data: value.data as CommonNodeType,
  }
}

function clipboardEdge(value: unknown): WorkflowEdge | null {
  if (!isRecord(value)) return null
  if (
    typeof value.id !== 'string' ||
    typeof value.source !== 'string' ||
    typeof value.target !== 'string'
  ) {
    return null
  }
  const data = isRecord(value.data)
    ? (value.data as WorkflowEdge['data'])
    : { sourceType: BlockEnum.LLM, targetType: BlockEnum.LLM }
  return {
    id: value.id,
    type: CUSTOM_EDGE,
    source: value.source,
    target: value.target,
    sourceHandle: typeof value.sourceHandle === 'string' ? value.sourceHandle : undefined,
    targetHandle: typeof value.targetHandle === 'string' ? value.targetHandle : undefined,
    zIndex: typeof value.zIndex === 'number' ? value.zIndex : undefined,
    data,
  }
}

export function stringifyClipboard(clip: WorkflowGraph, version = DSL_VERSION): string {
  return JSON.stringify({
    kind: WORKFLOW_CLIPBOARD_KIND,
    version,
    nodes: clip.nodes,
    edges: clip.edges,
  })
}

export function parseClipboard(text: string): WorkflowGraph | null {
  if (!text) return null
  try {
    const parsed = JSON.parse(text) as unknown
    if (!isRecord(parsed)) return null
    if (parsed.kind != null && parsed.kind !== WORKFLOW_CLIPBOARD_KIND) return null
    if (!Array.isArray(parsed.nodes)) return null
    const nodes = parsed.nodes
      .map(clipboardNode)
      .filter((node): node is WorkflowNode => Boolean(node))
    if (!nodes.length) return null
    const edges = Array.isArray(parsed.edges)
      ? parsed.edges.map(clipboardEdge).filter((edge): edge is WorkflowEdge => Boolean(edge))
      : []
    return cloneGraph({ nodes, edges })
  } catch {
    return null
  }
}

/**
 * 粘贴整段 clip。父容器若还在图里且没被一起拷走，子节点继续挂回去；
 * 否则升顶层。最后 `persistLayers`，不要把源图的 lift / z 带进新节点。
 * 单根（含带子孙的容器）才默认选中；多根框选粘贴不选，避免误开面板。
 */
export function pasteNodes(
  graph: WorkflowGraph,
  clip: WorkflowGraph,
  nextId: () => string,
  origin?: XYPosition,
): { graph: WorkflowGraph; nodeIds: string[]; selectId: string | null } {
  const clipIds = new Set(clip.nodes.map((node) => node.id))
  const pastable = clip.nodes.filter((node) => canPasteCopiedNode(node, clipIds))
  if (!pastable.length) return { graph, nodeIds: [], selectId: null }

  const byClipId = new Map(clip.nodes.map((node) => [node.id, node]))
  const pastableIds = new Set(pastable.map((node) => node.id))
  const nestDepth = (node: WorkflowNode) => {
    let depth = 0
    let parentId = node.parentNode
    const seen = new Set<string>()
    while (parentId && pastableIds.has(parentId) && !seen.has(parentId)) {
      seen.add(parentId)
      depth += 1
      parentId = byClipId.get(parentId)?.parentNode
    }
    return depth
  }
  // 先父后子：后面 `withNextStack` / 隶属旗标要看得见新父 id。
  const ordered = [...pastable].sort((a, b) => nestDepth(a) - nestDepth(b))

  const idMap = new Map<string, string>()
  for (const node of ordered) idMap.set(node.id, nextId())

  const roots = ordered.filter((node) => !node.parentNode || !pastableIds.has(node.parentNode))
  if (!roots.length) return { graph, nodeIds: [], selectId: null }
  const minX = Math.min(...roots.map((node) => node.position.x))
  const minY = Math.min(...roots.map((node) => node.position.y))
  const offset = origin
    ? { x: origin.x - minX, y: origin.y - minY }
    : findFreeGroupOffset(graph, roots)
  const dx = offset.x
  const dy = offset.y

  let acc = graph.nodes
  const copies = ordered.map((node) => {
    const mappedParent = node.parentNode ? idMap.get(node.parentNode) : undefined
    const existingParent =
      node.parentNode && graph.nodes.some((item) => item.id === node.parentNode)
    const parentId = mappedParent ?? (existingParent ? node.parentNode : undefined)
    const parentInClip = Boolean(node.parentNode && pastableIds.has(node.parentNode))
    const startId = containerStartNodeId(node.data)
    const mappedStart = startId ? idMap.get(startId) : undefined
    const copy = withNextStack(
      { nodes: acc, edges: graph.edges },
      {
        ...node,
        id: idMap.get(node.id) ?? nextId(),
        position: parentInClip
          ? { ...node.position }
          : { x: node.position.x + dx, y: node.position.y + dy },
        selected: roots.length === 1 && !parentInClip,
        parentNode: parentId,
        extent: parentId ? CONTAINER_CHILD_EXTENT : undefined,
        expandParent: parentId ? false : undefined,
        stack: undefined,
        zIndex: undefined,
        data: cloneData({
          ...node.data,
          ...containerMembershipInGraph(acc, parentId),
          ...(mappedStart ? { start_node_id: mappedStart } : {}),
        }),
      },
    )
    acc = [...acc, copy]
    return copy
  })

  const byCopyId = new Map(copies.map((node) => [node.id, node]))
  const edges = clip.edges
    .filter((edge) => pastableIds.has(edge.source) && pastableIds.has(edge.target))
    .map((edge) => {
      const source = idMap.get(edge.source) ?? edge.source
      const target = idMap.get(edge.target) ?? edge.target
      const sourceHandle = edge.sourceHandle ?? 'source'
      const targetHandle = edge.targetHandle ?? 'target'
      const sourceNode = byCopyId.get(source)
      const targetNode = byCopyId.get(target)
      return {
        ...edge,
        id: createEdgeId(source, sourceHandle, target, targetHandle),
        source,
        target,
        selected: false,
        zIndex: undefined,
        data: {
          ...edge.data,
          sourceType: sourceNode?.data.type ?? edge.data.sourceType,
          targetType: targetNode?.data.type ?? edge.data.targetType,
          ...edgeContainerFlags(sourceNode, targetNode),
        },
      }
    })

  let next: WorkflowGraph = {
    ...graph,
    nodes: [...graph.nodes.map((item) => ({ ...item, selected: false })), ...copies],
    edges: [...graph.edges, ...edges],
  }
  for (const copy of copies) {
    if (copy.parentNode) next = fitContainerInGraph(next, copy.parentNode)
  }
  return {
    graph: persistLayers(next),
    nodeIds: copies.map((node) => node.id),
    selectId: roots.length === 1 && roots[0] ? (idMap.get(roots[0].id) ?? null) : null,
  }
}
