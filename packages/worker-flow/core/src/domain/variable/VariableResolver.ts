import { VarType } from '@mg/worker-flow-core/types/workflow'
import type { NodeOutPutVar, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import { type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { scrubDeletedRefs } from './cleanup'
import { parsePromptTokens, serializePromptTokens } from './tokens'
import type { PromptToken } from './tokens'
import { toVariableReference } from './VariableReference'
import type { VariableReference } from './VariableReference'
import { getAvailableVariables, getUpstreamVars } from './graph-variables'

export type { VariableReference }

export type VariableResolver = {
  resolve: (graph: WorkflowGraph, nodeId: string, rules?: NodeRules) => NodeOutPutVar[]
  resolveTyped: (
    graph: WorkflowGraph,
    nodeId: string,
    expected: VarType,
    rules?: NodeRules,
  ) => NodeOutPutVar[]
  upstreamIds: (graph: WorkflowGraph, nodeId: string) => string[]
  parseTokens: (text: string) => PromptToken[]
  serializeTokens: (tokens: PromptToken[]) => string
  toReference: (nodeId: string, variable: string) => VariableReference
  scrubDeletedRefs: typeof scrubDeletedRefs
}

/** 当前节点只能引用上游可达节点。沿入边 BFS，不含自身。 */
export function getUpstreamNodeIds(graph: WorkflowGraph, nodeId: string): string[] {
  const visited = new Set<string>()
  const queue = [nodeId]
  while (queue.length) {
    const current = queue.shift()
    if (!current) break
    visited.add(current)
    for (const edge of graph.edges) {
      if (edge.target === current && !visited.has(edge.source)) queue.push(edge.source)
    }
  }
  visited.delete(nodeId)
  return [...visited]
}

export function filterVarsByType(groups: NodeOutPutVar[], expected: VarType): NodeOutPutVar[] {
  return groups
    .map((group) => ({
      ...group,
      vars: group.vars.filter((item) => item.type === expected || item.type === VarType.any),
    }))
    .filter((group) => group.vars.length > 0)
}

export function resolveUpstreamVars(
  graph: WorkflowGraph,
  nodeId: string,
  rules?: NodeRules,
): NodeOutPutVar[] {
  return getUpstreamVars(graph, nodeId, rules)
}

export function resolveUpstreamVarsOfType(
  graph: WorkflowGraph,
  nodeId: string,
  expected: VarType,
  rules?: NodeRules,
): NodeOutPutVar[] {
  return filterVarsByType(getAvailableVariables(graph, nodeId, rules), expected)
}

export function createVariableResolver(rules?: NodeRules): VariableResolver {
  return {
    resolve: (graph, nodeId, overrideRules) =>
      getAvailableVariables(graph, nodeId, overrideRules ?? rules),
    resolveTyped: (graph, nodeId, expected, overrideRules) =>
      resolveUpstreamVarsOfType(graph, nodeId, expected, overrideRules ?? rules),
    upstreamIds: getUpstreamNodeIds,
    parseTokens: parsePromptTokens,
    serializeTokens: serializePromptTokens,
    toReference: toVariableReference,
    scrubDeletedRefs,
  }
}
