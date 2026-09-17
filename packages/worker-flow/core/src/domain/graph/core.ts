/**
 * 图的浅/深拷贝与选中投影。`snapshotGraph` 只换壳不拷节点，给不可变更新复用身份；
 * `cloneGraph` 才是历史 / 剪贴板要的深拷贝。不要混用。
 */
import {
  CUSTOM_EDGE,
  CUSTOM_NODE,
  START_INITIAL_POSITION,
} from '@mg/worker-flow-core/constants/workflow'
import { persistLayers } from '@mg/worker-flow-core/domain/canvas/layers'
import { getDefaultNodeData } from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  AnyNodePatch,
  PersistentGraph,
  WorkflowGraph,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'
import { anyReplaced } from '@mg/worker-flow-core/utils/array'

function clonePlain<T>(value: T): T {
  try {
    return structuredClone(value)
  } catch {
    return JSON.parse(JSON.stringify(value)) as T
  }
}

export function cloneData<T>(value: T): T {
  return clonePlain(value)
}

/** 深拷贝。历史快照必须走这里，否则后续就地补丁会改掉已入栈的图。 */
export function cloneGraph<T extends WorkflowGraph>(graph: T): T {
  return {
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      type: CUSTOM_NODE,
      position: { x: node.position.x, y: node.position.y },
      selected: node.selected,
      width: node.width,
      height: node.height,
      parentNode: node.parentNode,
      extent: node.extent,
      expandParent: node.expandParent,
      stack: node.stack,
      zIndex: node.zIndex,
      style:
        node.style && typeof node.style === 'object' ? clonePlain({ ...node.style }) : undefined,
      data: cloneData(node.data),
    })),
    edges: graph.edges.map((edge) => ({
      id: edge.id,
      type: CUSTOM_EDGE,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle,
      targetHandle: edge.targetHandle,
      selected: edge.selected,
      zIndex: edge.zIndex,
      data: cloneData(edge.data),
    })),
    viewport: graph.viewport ? { ...graph.viewport } : undefined,
  } as T
}

/** 换一层 graph 壳，nodes/edges 数组引用保留。domain 算出下一张图时用，不是历史快照。 */
export function snapshotGraph<T extends WorkflowGraph>(graph: T): T {
  return {
    nodes: graph.nodes,
    edges: graph.edges,
    viewport: graph.viewport,
  } as T
}

export function findNode(graph: WorkflowGraph, id: string): WorkflowNode | undefined {
  return graph.nodes.find((node) => node.id === id)
}

export function indexById<T extends { id: string }>(items: readonly T[]) {
  return new Map(items.map((item) => [item.id, item]))
}

export function edgeTargetsBySource(edges: WorkflowGraph['edges']) {
  const map = new Map<string, string[]>()
  for (const edge of edges) {
    const list = map.get(edge.source)
    if (list) list.push(edge.target)
    else map.set(edge.source, [edge.target])
  }
  return map
}

export function edgesByTarget(edges: WorkflowGraph['edges']) {
  const map = new Map<string, WorkflowGraph['edges']>()
  for (const edge of edges) {
    const list = map.get(edge.target)
    if (list) list.push(edge)
    else map.set(edge.target, [edge])
  }
  return map
}

/** 空工作流：只有 Start。新建 / 重置都走它，保证有且仅有一个开始节点。 */
export function createStartGraph(nodeId: string): PersistentGraph {
  return persistLayers({
    nodes: [
      {
        id: nodeId,
        type: CUSTOM_NODE,
        position: { ...START_INITIAL_POSITION },
        stack: 0,
        data: getDefaultNodeData(BlockEnum.Start),
      },
    ],
    edges: [],
  })
}

/**
 * 单击投影 Vue Flow `selected`。同时清掉边的 selected。
 * 框选不要走这里——多选是 vue-flow 自己写的，再 mark 会把框选打成单选。
 */
export function markSelected<T extends WorkflowGraph>(graph: T, id: string | null): T {
  const nodes = graph.nodes.map((node) => {
    const selected = node.id === id
    if (Boolean(node.selected) === selected) return node
    return { ...node, selected }
  })
  const edges = graph.edges.map((edge) => {
    if (!edge.selected) return edge
    return { ...edge, selected: false }
  })
  const nodesChanged = anyReplaced(graph.nodes, nodes)
  const edgesChanged = anyReplaced(graph.edges, edges)
  if (!nodesChanged && !edgesChanged) return graph
  return {
    ...snapshotGraph(graph),
    nodes: nodesChanged ? nodes : graph.nodes,
    edges: edgesChanged ? edges : graph.edges,
  }
}

/** 只改边的 selected，不动节点。点连线不拆节点三种选中。 */
export function markEdgeSelected<T extends WorkflowGraph>(graph: T, edgeId: string | null): T {
  const edges = graph.edges.map((edge) => {
    const selected = edge.id === edgeId
    if (Boolean(edge.selected) === selected) return edge
    return { ...edge, selected }
  })
  if (!anyReplaced(graph.edges, edges)) return graph
  return {
    ...snapshotGraph(graph),
    nodes: graph.nodes,
    edges,
  }
}

export function isNoopDataPatch(data: WorkflowNode['data'], patch: AnyNodePatch) {
  return Object.entries(patch).every(
    ([key, value]) => (data as Record<string, unknown>)[key] === value,
  )
}

export function withNodeSize(node: WorkflowNode, width: number, height: number): WorkflowNode {
  const nextWidth = Math.round(width)
  const nextHeight = Math.round(height)
  if (node.width === nextWidth && node.height === nextHeight) return node
  return {
    ...node,
    width: nextWidth,
    height: nextHeight,
    style: {
      ...node.style,
      width: `${nextWidth}px`,
      height: `${nextHeight}px`,
    },
  }
}

/** 位置或宽高变了。Preview 提交用：只平移镜头不算改图。 */
export function geometryChanged(before: WorkflowGraph, after: WorkflowGraph) {
  const nowById = indexById(after.nodes)
  return before.nodes.some((node) => {
    const now = nowById.get(node.id)
    return Boolean(
      now &&
      (now.position.x !== node.position.x ||
        now.position.y !== node.position.y ||
        now.width !== node.width ||
        now.height !== node.height),
    )
  })
}

/**
 * 浅比较节点 data。domain 层走不可变更新，嵌套字段引用未变即内容未变。
 * 比 JSON.stringify 更正确：后者对键顺序敏感，会把 `{a,b}` 与 `{b,a}` 判成变更。
 */
export function nodeDataShallowEqual(
  before: WorkflowNode['data'],
  after: WorkflowNode['data'],
): boolean {
  if (before === after) return true
  const left = before as Record<string, unknown>
  const right = after as Record<string, unknown>
  const keys = Object.keys(left)
  if (keys.length !== Object.keys(right).length) return false
  for (const key of keys) {
    if (left[key] !== right[key]) return false
  }
  return true
}

/** Preview 有没有值得打历史。几何或 data 任一变了才算。 */
export function contentsChanged(before: WorkflowGraph, after: WorkflowGraph) {
  if (geometryChanged(before, after)) return true
  if (before.nodes.length !== after.nodes.length) return true
  const nowById = indexById(after.nodes)
  return before.nodes.some((node) => {
    const now = nowById.get(node.id)
    if (!now) return true
    if (nodeDataShallowEqual(node.data, now.data)) return false
    // cloneGraph / 历史快照会换掉嵌套引用，浅比较会误报；值相同则仍视为未变
    return JSON.stringify(node.data) !== JSON.stringify(now.data)
  })
}

export function indexIncomingTargets(edges: WorkflowGraph['edges']): Set<string> {
  const targets = new Set<string>()
  for (const edge of edges) {
    if ((edge.targetHandle ?? 'target') === 'target') targets.add(edge.target)
  }
  return targets
}

export function indexChildrenByParent(nodes: readonly WorkflowNode[]): Map<string, WorkflowNode[]> {
  const byParent = new Map<string, WorkflowNode[]>()
  for (const node of nodes) {
    const parentId = node.parentNode
    if (!parentId) continue
    const list = byParent.get(parentId)
    if (list) list.push(node)
    else byParent.set(parentId, [node])
  }
  return byParent
}

/**
 * 无法做到编译期类型安全，这是原理性的：`id` 是运行时字符串，图里那个节点的 type
 * 只有运行时才知道。编译期保护由上层的 `updateNodeData<K>` 提供，此处只做宽松接收。
 */
export function patchNodeData(
  graph: WorkflowGraph,
  id: string,
  patch: AnyNodePatch,
): WorkflowGraph {
  const nodes = graph.nodes.map((node) => {
    if (node.id !== id) return node
    if (isNoopDataPatch(node.data, patch)) return node
    return {
      ...node,
      data: { ...node.data, ...patch } as WorkflowNode['data'],
    }
  })
  if (!anyReplaced(graph.nodes, nodes)) return graph
  return { ...snapshotGraph(graph), nodes }
}
