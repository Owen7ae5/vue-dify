import type { WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'

/** 选中 / 位移换节点壳时 data 引用不变，图级规则不用重跑。 */
export function sameValidationInput(
  prevNodes: readonly WorkflowNode[],
  prevEdges: WorkflowGraph['edges'],
  nodes: readonly WorkflowNode[],
  edges: WorkflowGraph['edges'],
) {
  if (prevNodes === nodes && prevEdges === edges) return true
  if (prevNodes.length !== nodes.length || prevEdges.length !== edges.length) return false
  return (
    prevNodes.every((prev, i) => {
      const next = nodes[i]
      return next?.id === prev.id && next.data === prev.data && next.parentNode === prev.parentNode
    }) &&
    prevEdges.every((prev, i) => {
      const next = edges[i]
      return (
        next?.id === prev.id &&
        next.source === prev.source &&
        next.target === prev.target &&
        (next.sourceHandle ?? 'source') === (prev.sourceHandle ?? 'source') &&
        (next.targetHandle ?? 'target') === (prev.targetHandle ?? 'target')
      )
    })
  )
}
