/**
 * 图级校验。节点配置错误走 `validateNode`；连线能不能连是 `connect.ts` 的事，
 * 这里只事后报告环、孤立点、不可达结束。空容器只看有没有非锚点孩子——Loop /
 * Iteration 自带的 Start/End 不算内容。
 */
import { collectDownstreamIds } from '@mg/worker-flow-core/domain/canvas/layout'
import { indexAvailableVariables } from '@mg/worker-flow-core/domain/variable/index'
import { hasCycle } from '@mg/worker-flow-core/domain/graph/index'
import {
  getNodeKind,
  getSourceHandles,
  isAnchorType,
  isContainerType,
  isEndType,
  isEntryType,
  type NodeRules,
} from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type { NodeOutPutVar, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import { validateNode } from './NodeValidator'
import type { Issue, IssueCode, IssueLevel, ValidationResult } from './types'

const TEMPLATE_REF = /\{\{#([^.{}#]+)\.([^#]+)#\}\}/g

const SELECTOR_KEY = /(?:^|_)selector$|^variable$|^query$/

type VarRef = {
  nodeId: string
  variable: string
  field?: string
}

function issue(
  code: IssueCode,
  level: IssueLevel,
  nodeId: string | null,
  message: string,
  field?: string,
): Issue {
  return field ? { code, level, nodeId, field, message } : { code, level, nodeId, message }
}

function startFamily(graph: WorkflowGraph) {
  return graph.nodes.filter(
    (node) => node.data.type === BlockEnum.Start || node.data.type === BlockEnum.StartPlaceholder,
  )
}

function entryNodes(graph: WorkflowGraph, rules?: NodeRules) {
  return graph.nodes.filter((node) => isEntryType(node.data.type, rules))
}

function checkStart(graph: WorkflowGraph, rules?: NodeRules): Issue[] {
  if (startFamily(graph).length > 1) {
    return [issue('missing-start', 'error', null, '开始节点与开始占位合计至多一个')]
  }
  if (entryNodes(graph, rules).length === 0) {
    return [issue('missing-start', 'error', null, '至少需要一个入口节点')]
  }
  return []
}

function linkedNodeIds(graph: WorkflowGraph) {
  const linked = new Set<string>()
  for (const edge of graph.edges) {
    linked.add(edge.source)
    linked.add(edge.target)
  }
  return linked
}

/** Start / Note / 锚点本来就可以不连，不要报孤立。 */
function checkIsolated(graph: WorkflowGraph, rules?: NodeRules): Issue[] {
  const linked = linkedNodeIds(graph)
  return graph.nodes.flatMap((node) => {
    if (isEntryType(node.data.type, rules)) return []
    if (getNodeKind(node.data.type, rules) === 'note') return []
    if (isAnchorType(node.data.type, rules)) return []
    if (linked.has(node.id)) return []
    return [issue('isolated-node', 'warning', node.id, '此节点尚未连接到其他节点')]
  })
}

function checkEndReachable(graph: WorkflowGraph, rules?: NodeRules): Issue[] {
  const starts = entryNodes(graph, rules)
  if (!starts.length) return []
  const reachable = new Set<string>()
  for (const start of starts) {
    for (const id of collectDownstreamIds(graph, start.id)) reachable.add(id)
  }
  const reachedEnd = graph.nodes.some(
    (node) => reachable.has(node.id) && isEndType(node.data.type, rules),
  )
  if (reachedEnd) return []
  return [issue('end-unreachable', 'error', null, '从开始节点无法到达任何结束节点')]
}

function checkCycle(graph: WorkflowGraph): Issue[] {
  if (!hasCycle(graph)) return []
  return [issue('cycle', 'error', null, '图中存在循环依赖')]
}

/** 锚点不算内容。Loop 只有起终点时仍是 empty-container，不要在节点 validate 里再写一遍。 */
function checkEmptyContainers(graph: WorkflowGraph, rules?: NodeRules): Issue[] {
  const hasContent = new Set<string>()
  for (const child of graph.nodes) {
    if (child.parentNode && !isAnchorType(child.data.type, rules)) hasContent.add(child.parentNode)
  }
  return graph.nodes.flatMap((node) => {
    if (!isContainerType(node.data.type, rules)) return []
    if (hasContent.has(node.id)) return []
    return [issue('empty-container', 'warning', node.id, '容器内没有内容节点')]
  })
}

function connectedSourceHandles(graph: WorkflowGraph) {
  const connected = new Set<string>()
  for (const edge of graph.edges) {
    connected.add(`${edge.source}\0${edge.sourceHandle ?? 'source'}`)
  }
  return connected
}

/** 只查多出口节点（If-Else / 分类器）。单 handle 未连是孤立点或未达结束，不在这里重复报。 */
function checkUnconnectedHandles(graph: WorkflowGraph, rules?: NodeRules): Issue[] {
  const connected = connectedSourceHandles(graph)
  return graph.nodes.flatMap((node) => {
    const handles = getSourceHandles(node.data, rules)
    if (handles.length < 2) return []
    return handles.flatMap((handle) => {
      if (connected.has(`${node.id}\0${handle.id}`)) return []
      return [
        issue(
          'unconnected-handle',
          'warning',
          node.id,
          `分支「${handle.label || handle.id}」未连接`,
          handle.id,
        ),
      ]
    })
  })
}

function isSelectorKey(key: string) {
  return SELECTOR_KEY.test(key)
}

function collectVarRefs(value: unknown, field: string | undefined, acc: VarRef[]) {
  if (typeof value === 'string') {
    TEMPLATE_REF.lastIndex = 0
    for (const match of value.matchAll(TEMPLATE_REF)) {
      const nodeId = match[1]
      const variable = match[2]
      if (nodeId && variable) acc.push({ nodeId, variable, field })
    }
    return
  }
  if (Array.isArray(value)) {
    const items = value as unknown[]
    const nodeId = items[0]
    const variable = items[1]
    if (
      field &&
      isSelectorKey(field) &&
      typeof nodeId === 'string' &&
      typeof variable === 'string' &&
      nodeId &&
      variable
    ) {
      acc.push({ nodeId, variable, field })
      return
    }
    for (const item of items) collectVarRefs(item, field, acc)
    return
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      collectVarRefs(nested, key, acc)
    }
  }
}

function expectedVarType(field?: string) {
  if (!field) return undefined
  if (field === 'variable' || field === 'list_variable' || field.endsWith('_list')) {
    return VarType.arrayObject
  }
  return undefined
}

type UpstreamVar = NodeOutPutVar['vars'][number]

/**
 * 预构建上游变量索引：当前节点 id → 上游节点 id → 变量名 → Var。
 *
 * 只给真正有引用的节点走一次共享邻接的 BFS；无引用的节点不建索引。
 */
function buildVarIndex(
  graph: WorkflowGraph,
  nodeIds: Iterable<string>,
  rules?: NodeRules,
): Map<string, Map<string, Map<string, UpstreamVar>>> {
  const index = new Map<string, Map<string, Map<string, UpstreamVar>>>()
  for (const [id, groups] of indexAvailableVariables(graph, nodeIds, rules)) {
    const nodeMap = new Map<string, Map<string, UpstreamVar>>()
    for (const group of groups) {
      const varMap = new Map<string, UpstreamVar>()
      for (const item of group.vars) varMap.set(item.variable, item)
      nodeMap.set(group.nodeId, varMap)
    }
    index.set(id, nodeMap)
  }
  return index
}

/**
 * `{{#node.var#}}` 和 selector 元组。只能引用上游（含容器外层），
 * 下游 / 兄弟分支的变量算 invalid-var-ref。
 */
function checkVarRefs(graph: WorkflowGraph, rules?: NodeRules): Issue[] {
  const withRefs: Array<{ id: string; refs: VarRef[] }> = []
  for (const node of graph.nodes) {
    if (getNodeKind(node.data.type, rules) === 'note') continue
    const refs: VarRef[] = []
    collectVarRefs(node.data, undefined, refs)
    if (refs.length) withRefs.push({ id: node.id, refs })
  }
  if (!withRefs.length) return []

  const varIndex = buildVarIndex(
    graph,
    withRefs.map((item) => item.id),
    rules,
  )
  return withRefs.flatMap(({ id, refs }) => {
    const nodeIndex = varIndex.get(id)
    return refs.flatMap((ref) => {
      const found = nodeIndex?.get(ref.nodeId)?.get(ref.variable)
      if (!found) {
        return [
          issue(
            'invalid-var-ref',
            'error',
            id,
            `引用了不存在的变量 ${ref.nodeId}.${ref.variable}`,
            ref.field,
          ),
        ]
      }
      const expected = expectedVarType(ref.field)
      if (expected && found.type !== VarType.any && found.type !== expected) {
        return [
          issue(
            'var-type-mismatch',
            'error',
            id,
            `变量 ${ref.nodeId}.${ref.variable} 类型为 ${found.type}，期望 ${expected}`,
            ref.field,
          ),
        ]
      }
      return []
    })
  })
}

export function byCodeThenNode(left: Issue, right: Issue) {
  if (left.code !== right.code) return left.code.localeCompare(right.code)
  return (left.nodeId ?? '').localeCompare(right.nodeId ?? '')
}

/** 只检查图级结构和边拓扑关联的规则，不包含逐节点的 validateNode（供增量 store 使用） */
export function validateGraphStructure(graph: WorkflowGraph, rules?: NodeRules): Issue[] {
  return [
    ...checkStart(graph, rules),
    ...checkIsolated(graph, rules),
    ...checkEndReachable(graph, rules),
    ...checkCycle(graph),
    ...checkEmptyContainers(graph, rules),
    ...checkUnconnectedHandles(graph, rules),
    ...checkVarRefs(graph, rules),
  ].sort(byCodeThenNode)
}

/** 图级规则 + 各节点 `validate`。结果是派生值，不要在 canvas 里缓存一份。 */
export function validateGraph(graph: WorkflowGraph, rules?: NodeRules): ValidationResult {
  const issues = [
    ...validateGraphStructure(graph, rules),
    ...graph.nodes.flatMap((node) => validateNode(node.data, node.id, rules)),
  ].sort(byCodeThenNode)
  return {
    issues,
    errors: issues.filter((item) => item.level === 'error').length,
    warnings: issues.filter((item) => item.level === 'warning').length,
  }
}
