/**
 * 连线合法性。校验 issues 只事后报告环 / 孤立点，真正拦连线在这里。
 * 只允许同一父级（或都在顶层）；容器壳和内部子节点不能互连。
 */
import { CUSTOM_EDGE } from '@mg/worker-flow-core/constants/workflow'
import {
  edgeContainerFlags,
  isInsideContainer,
} from '@mg/worker-flow-core/domain/container/index'
import { persistLayers } from '@mg/worker-flow-core/domain/canvas/layers'
import {
  canBeConnectionSource,
  canBeConnectionTarget,
  getAvailableNextBlocks,
  getAvailablePrevBlocks,
  getSourceHandles,
  type NodeRules,
} from '@mg/worker-flow-core/domain/node-rules'
import type { GraphConnection } from '@mg/worker-flow-core/domain/graph/types'
import {
  edgeTargetsBySource,
  findNode,
  snapshotGraph,
} from '@mg/worker-flow-core/domain/graph/core'
import { AppMode } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import { createEdgeId } from '@mg/worker-flow-core/utils/id'

export function canAddNextFrom(
  graph: WorkflowGraph,
  sourceId: string,
  mode: AppMode = AppMode.Workflow,
  rules?: NodeRules,
): boolean {
  const source = findNode(graph, sourceId)
  if (!source) return false
  return (
    getAvailableNextBlocks(
      source.data.type,
      {
        insideContainer: isInsideContainer(source),
        mode,
      },
      rules,
    ).length > 0
  )
}

export function hasIncomingEdge(graph: WorkflowGraph, nodeId: string, handle = 'target') {
  return graph.edges.some(
    (edge) => edge.target === nodeId && (edge.targetHandle ?? 'target') === handle,
  )
}

/** 目标已有入边则不能再「之前插入」，否则会截成双入口。 */
export function canAddPrevTo(
  graph: WorkflowGraph,
  targetId: string,
  mode: AppMode = AppMode.Workflow,
  rules?: NodeRules,
): boolean {
  const target = findNode(graph, targetId)
  if (!target || hasIncomingEdge(graph, target.id)) return false
  return (
    getAvailablePrevBlocks(
      target.data.type,
      {
        insideContainer: isInsideContainer(target),
        mode,
      },
      rules,
    ).length > 0
  )
}

export function hasCycle(graph: WorkflowGraph): boolean {
  const outgoing = edgeTargetsBySource(graph.edges)
  const visiting = new Set<string>()
  const seen = new Set<string>()

  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true
    if (seen.has(id)) return false
    visiting.add(id)
    for (const next of outgoing.get(id) ?? []) {
      if (visit(next)) return true
    }
    visiting.delete(id)
    seen.add(id)
    return false
  }

  return graph.nodes.some((node) => visit(node.id))
}

/** 从 target 能否走到 source。工作流图是 DAG，连回去就是环。 */
export function wouldCreateCycle(
  graph: WorkflowGraph,
  sourceId: string,
  targetId: string,
): boolean {
  const outgoing = edgeTargetsBySource(graph.edges)
  const seen = new Set<string>()
  const stack = [targetId]
  while (stack.length) {
    const id = stack.pop()
    if (!id) break
    if (id === sourceId) return true
    if (seen.has(id)) continue
    seen.add(id)
    const next = outgoing.get(id)
    if (next) for (const target of next) stack.push(target)
  }
  return false
}

/**
 * 手势里能不能落这条边。跨容器、连到自己的父 / 子、锚点方向反了，都在这里挡掉。
 * 类型白名单问 node-rules，不要在组件里再写一份。
 */
export function canConnect(
  graph: WorkflowGraph,
  sourceId: string,
  targetId: string,
  rules?: NodeRules,
): boolean {
  const source = findNode(graph, sourceId)
  const target = findNode(graph, targetId)
  if (!source || !target) return false
  if (source.id === target.id) return false
  if (!canBeConnectionSource(source.data.type, rules)) return false
  if (!canBeConnectionTarget(target.data.type, rules)) return false
  if (source.parentNode === target.id || target.parentNode === source.id) return false
  if ((source.parentNode ?? null) !== (target.parentNode ?? null)) return false
  return !wouldCreateCycle(graph, source.id, target.id)
}

/** 过 `canConnect` 才写入。边的容器旗标按两端现算，不抄旧值。 */
export function connectNodes(
  graph: WorkflowGraph,
  connection: GraphConnection,
  rules?: NodeRules,
): WorkflowGraph {
  const source = findNode(graph, connection.source)
  const target = findNode(graph, connection.target)
  if (!source || !target || !canConnect(graph, source.id, target.id, rules)) return graph

  const handles = getSourceHandles(source.data, rules)
  const sourceHandle =
    connection.sourceHandle && handles.some((item) => item.id === connection.sourceHandle)
      ? connection.sourceHandle
      : (handles[0]?.id ?? 'source')
  const targetHandle = connection.targetHandle ?? 'target'
  const id = createEdgeId(source.id, sourceHandle, target.id, targetHandle)
  if (graph.edges.some((edge) => edge.id === id)) return graph

  return persistLayers({
    ...snapshotGraph(graph),
    edges: [
      ...graph.edges,
      {
        id,
        type: CUSTOM_EDGE,
        source: source.id,
        sourceHandle,
        target: target.id,
        targetHandle,
        data: {
          sourceType: source.data.type,
          targetType: target.data.type,
          ...edgeContainerFlags(source, target),
        },
      },
    ],
  })
}
