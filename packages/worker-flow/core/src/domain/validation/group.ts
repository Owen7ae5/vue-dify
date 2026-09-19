import { isContainerType } from '@mg/worker-flow-core/domain/node-rules'
import type { WorkflowNode } from '@mg/worker-flow-core/types/workflow'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { Issue, IssueLevel } from './types'

export type IssueGroup = {
  key: string
  nodeId: string | null
  title: string
  type: BlockEnum | null
  issues: Issue[]
}

export type NodeIssueBadge = {
  level: IssueLevel
  title: string
}

/** issues 按 nodeId 归组；图级 issue（nodeId 为空）不归属任何节点。 */
export function issuesByNodeId(issues: Issue[]): Map<string, Issue[]> {
  const byNodeId = new Map<string, Issue[]>()
  for (const issue of issues) {
    if (!issue.nodeId) continue
    const list = byNodeId.get(issue.nodeId)
    if (list) list.push(issue)
    else byNodeId.set(issue.nodeId, [issue])
  }
  return byNodeId
}

function pickBadge(issues: Issue[]): NodeIssueBadge | null {
  const error = issues.find((issue) => issue.level === 'error')
  if (error) return { level: 'error', title: error.message }
  const warning = issues.find((issue) => issue.level === 'warning')
  if (warning) return { level: 'warning', title: warning.message }
  return null
}

function descendantIds(nodes: WorkflowNode[], rootId: string) {
  const byParent = new Map<string, string[]>()
  for (const node of nodes) {
    if (!node.parentNode) continue
    const list = byParent.get(node.parentNode)
    if (list) list.push(node.id)
    else byParent.set(node.parentNode, [node.id])
  }
  const ids = new Set<string>()
  const stack = [...(byParent.get(rootId) ?? [])]
  while (stack.length) {
    const id = stack.pop()
    if (id === undefined) continue
    ids.add(id)
    const children = byParent.get(id)
    if (children) stack.push(...children)
  }
  return ids
}

export function nodeIssueBadge(
  issues: Issue[],
  nodes: WorkflowNode[],
  nodeId: string,
): NodeIssueBadge | null {
  const own = pickBadge(issues.filter((issue) => issue.nodeId === nodeId))
  if (own?.level === 'error') return own
  const node = nodes.find((item) => item.id === nodeId)
  if (!node || !isContainerType(node.data.type)) return own
  const nestedIds = descendantIds(nodes, nodeId)
  const nested = pickBadge(
    issues.filter((issue) => {
      const id = issue.nodeId
      return id !== null && nestedIds.has(id)
    }),
  )
  if (nested?.level === 'error') return nested
  return own ?? nested
}

/**
 * 全节点徽标一次算完：issue 沿 parentNode 上行登记到每个祖先容器，
 * 与逐节点 `nodeIssueBadge` 同语义（own error > nested error > own ?? nested），
 * 但不再为每个容器重跑 descendantIds——整体 O(N + issues × 深度)。
 */
export function nodeIssueBadges(
  issues: Issue[],
  nodes: WorkflowNode[],
): Map<string, NodeIssueBadge | null> {
  const parentOf = new Map<string, string | undefined>()
  const containerIds = new Set<string>()
  for (const node of nodes) {
    parentOf.set(node.id, node.parentNode)
    if (isContainerType(node.data.type)) containerIds.add(node.id)
  }
  const ownById = new Map<string, Issue[]>()
  const nestedByRoot = new Map<string, Issue[]>()
  for (const issue of issues) {
    const id = issue.nodeId
    if (id !== null) {
      const list = ownById.get(id)
      if (list) list.push(issue)
      else ownById.set(id, [issue])
    }
    let ancestor = id !== null ? parentOf.get(id) : undefined
    while (ancestor !== undefined) {
      if (containerIds.has(ancestor)) {
        const list = nestedByRoot.get(ancestor)
        if (list) list.push(issue)
        else nestedByRoot.set(ancestor, [issue])
      }
      ancestor = parentOf.get(ancestor)
    }
  }
  const badges = new Map<string, NodeIssueBadge | null>()
  for (const node of nodes) {
    const own = pickBadge(ownById.get(node.id) ?? [])
    if (own?.level === 'error' || !containerIds.has(node.id)) {
      badges.set(node.id, own)
      continue
    }
    const nested = pickBadge(nestedByRoot.get(node.id) ?? [])
    badges.set(node.id, nested?.level === 'error' ? nested : (own ?? nested))
  }
  return badges
}

function groupTitle(node: WorkflowNode | undefined, nodeId: string | null) {
  return node?.data.title || nodeId || '工作流'
}

function groupOrder(nodes: WorkflowNode[]) {
  const index = new Map(nodes.map((node, i) => [node.id, i]))
  return (group: IssueGroup) => {
    if (group.nodeId === null) return -1
    return index.get(group.nodeId) ?? Number.POSITIVE_INFINITY
  }
}

/** 按节点扁平分组，容器内节点与顶层节点并列，不嵌套。 */
export function groupIssues(issues: Issue[], nodes: WorkflowNode[]): IssueGroup[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]))
  const groups = new Map<string, IssueGroup>()

  for (const issue of issues) {
    const key = issue.nodeId ?? 'graph'
    const existing = groups.get(key)
    if (existing) {
      existing.issues.push(issue)
      continue
    }
    const node = issue.nodeId ? nodesById.get(issue.nodeId) : undefined
    groups.set(key, {
      key,
      nodeId: issue.nodeId,
      title: groupTitle(node, issue.nodeId),
      type: node?.data.type ?? null,
      issues: [issue],
    })
  }

  const orderOf = groupOrder(nodes)
  return [...groups.values()].sort((left, right) => orderOf(left) - orderOf(right))
}
