import { indexById, edgesByTarget } from '@mg/worker-flow-core/domain/graph/core'
import { getNodeOutputVars, type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  NodeOutPutVar,
  WorkflowGraph,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'

const SYSTEM_NODE: NodeOutPutVar = {
  nodeId: 'system',
  title: '系统变量',
  vars: [
    { variable: 'sys.system_time', type: 'string' },
    { variable: 'sys.user_id', type: 'string' },
    { variable: 'sys.conversation_id', type: 'string' },
    { variable: 'sys.app_id', type: 'string' },
    { variable: 'sys.workflow_id', type: 'string' },
    { variable: 'sys.execution_id', type: 'string' },
  ],
  isStartNode: false,
}

type WalkCtx = {
  graph: WorkflowGraph
  rules?: NodeRules
  byId: Map<string, WorkflowNode>
  incoming: ReturnType<typeof edgesByTarget>
  outputs: Map<string, NodeOutPutVar['vars']>
}

function makeWalkCtx(graph: WorkflowGraph, rules?: NodeRules): WalkCtx {
  return {
    graph,
    rules,
    byId: indexById(graph.nodes),
    incoming: edgesByTarget(graph.edges),
    outputs: new Map(),
  }
}

function outputVars(ctx: WalkCtx, node: WorkflowNode) {
  let vars = ctx.outputs.get(node.id)
  if (!vars) {
    vars = getNodeOutputVars(node.data, ctx.rules)
    ctx.outputs.set(node.id, vars)
  }
  return vars
}

function walkUpstream(ctx: WalkCtx, nodeId: string): NodeOutPutVar[] {
  const seen = new Set<string>()
  const walk = (id: string): NodeOutPutVar[] => {
    return (ctx.incoming.get(id) ?? []).flatMap((edge) => {
      if (seen.has(edge.source)) return []
      seen.add(edge.source)
      const source = ctx.byId.get(edge.source)
      if (!source) return []
      return [
        {
          nodeId: source.id,
          title: source.data.title,
          vars: outputVars(ctx, source),
          isStartNode: source.data.type === BlockEnum.Start,
          nodeType: source.data.type,
        },
        ...walk(source.id),
      ]
    })
  }

  const current = ctx.byId.get(nodeId)
  const result = walk(nodeId)
  if (!current?.parentNode) return result

  const start = ctx.graph.nodes.find(
    (node) =>
      node.parentNode === current.parentNode &&
      (node.data.type === BlockEnum.IterationStart || node.data.type === BlockEnum.LoopStart),
  )
  if (start && !result.some((item) => item.nodeId === start.id)) {
    result.unshift({
      nodeId: start.id,
      title: start.data.title || start.data.type,
      vars: outputVars(ctx, start),
      nodeType: start.data.type,
    })
  }
  return [...result, ...walk(current.parentNode)]
}

function addSystemVariables(vars: NodeOutPutVar[]): NodeOutPutVar[] {
  return [SYSTEM_NODE, ...vars]
}

/**
 * 面板变量选择器的上游。沿入边回溯；容器内还要带上锚点 Start，并再走上一级父块，
 * 否则循环 / 迭代里引用不到外层变量。
 */
export function getUpstreamVars(
  graph: WorkflowGraph,
  nodeId: string,
  rules?: NodeRules,
): NodeOutPutVar[] {
  return walkUpstream(makeWalkCtx(graph, rules), nodeId)
}

/** 上游变量 + 系统变量。供变量选择器与校验使用。 */
export function getAvailableVariables(
  graph: WorkflowGraph,
  nodeId: string,
  rules?: NodeRules,
): NodeOutPutVar[] {
  return addSystemVariables(getUpstreamVars(graph, nodeId, rules))
}

/**
 * 一次建邻接与输出缓存，给多个节点取上游。校验用，避免每节点重建 adjacency。
 */
export function indexAvailableVariables(
  graph: WorkflowGraph,
  nodeIds: Iterable<string>,
  rules?: NodeRules,
): Map<string, NodeOutPutVar[]> {
  const ctx = makeWalkCtx(graph, rules)
  const index = new Map<string, NodeOutPutVar[]>()
  for (const id of nodeIds) {
    index.set(id, addSystemVariables(walkUpstream(ctx, id)))
  }
  return index
}
