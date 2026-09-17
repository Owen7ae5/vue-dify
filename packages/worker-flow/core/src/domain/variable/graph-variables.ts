import { indexById, edgesByTarget } from '@mg/worker-flow-core/domain/graph/core'
import { getNodeOutputVars, type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { NodeOutPutVar, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'

/**
 * 面板变量选择器的上游。沿入边回溯；容器内还要带上锚点 Start，并再走上一级父块，
 * 否则循环 / 迭代里引用不到外层变量。
 */
export function getUpstreamVars(
  graph: WorkflowGraph,
  nodeId: string,
  rules?: NodeRules,
): NodeOutPutVar[] {
  const byId = indexById(graph.nodes)
  const incoming = edgesByTarget(graph.edges)
  const seen = new Set<string>()

  const walk = (id: string): NodeOutPutVar[] => {
    return (incoming.get(id) ?? []).flatMap((edge) => {
      if (seen.has(edge.source)) return []
      seen.add(edge.source)
      const source = byId.get(edge.source)
      if (!source) return []
      return [
        {
          nodeId: source.id,
          title: source.data.title,
          vars: getNodeOutputVars(source.data, rules),
          isStartNode: source.data.type === BlockEnum.Start,
        },
        ...walk(source.id),
      ]
    })
  }

  const current = byId.get(nodeId)
  const result = walk(nodeId)
  if (!current?.parentNode) return result

  const start = graph.nodes.find(
    (node) =>
      node.parentNode === current.parentNode &&
      (node.data.type === BlockEnum.IterationStart || node.data.type === BlockEnum.LoopStart),
  )
  if (start && !result.some((item) => item.nodeId === start.id)) {
    result.unshift({
      nodeId: start.id,
      title: start.data.title || start.data.type,
      vars: getNodeOutputVars(start.data, rules),
    })
  }
  return [...result, ...walk(current.parentNode)]
}

/** 添加 system.* 系统变量到变量列表 */
function addSystemVariables(vars: NodeOutPutVar[]): NodeOutPutVar[] {
  const systemNode: NodeOutPutVar = {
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
  return [systemNode, ...vars]
}

/** 上游变量 + 系统变量。供变量选择器与校验使用。 */
export function getAvailableVariables(
  graph: WorkflowGraph,
  nodeId: string,
  rules?: NodeRules,
): NodeOutPutVar[] {
  return addSystemVariables(getUpstreamVars(graph, nodeId, rules))
}
