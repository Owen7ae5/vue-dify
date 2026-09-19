import { indexById } from '@mg/worker-flow-core/domain/graph/core'
import { getNodeKind } from '@mg/worker-flow-core/domain/node-rules'
import type { WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'

/**
 * 历史条目标签。结构变更优先于 data，data 优先于几何——
 * 拖完再改标题，应记「更改节点」而不是「移动节点」。
 */
export const HistoryEvent = {
  NodeTitleChange: 'NodeTitleChange',
  NodeDescriptionChange: 'NodeDescriptionChange',
  NodeDragStop: 'NodeDragStop',
  NodeChange: 'NodeChange',
  NodeConnect: 'NodeConnect',
  NodePaste: 'NodePaste',
  NodeDelete: 'NodeDelete',
  EdgeDelete: 'EdgeDelete',
  NodeAdd: 'NodeAdd',
  NodeResize: 'NodeResize',
  NoteAdd: 'NoteAdd',
  NoteChange: 'NoteChange',
  NoteDelete: 'NoteDelete',
  LayoutOrganize: 'LayoutOrganize',
} as const

export type HistoryEvent = (typeof HistoryEvent)[keyof typeof HistoryEvent]

export type HistoryEventMeta = {
  nodeId?: string
  nodeTitle?: string
}

export type HistoryTag = {
  event: HistoryEvent
  meta?: HistoryEventMeta
}

export type HistoryListItem = {
  delta: number
  current: boolean
  event?: HistoryEvent
  meta?: HistoryEventMeta
}

const EVENT_LABEL: Record<HistoryEvent, string> = {
  NodeTitleChange: '更改节点标题',
  NodeDescriptionChange: '更改节点描述',
  NodeDragStop: '移动节点',
  NodeChange: '更改节点',
  NodeConnect: '连接节点',
  NodePaste: '粘贴节点',
  NodeDelete: '删除节点',
  EdgeDelete: '删除连线',
  NodeAdd: '添加节点',
  NodeResize: '调整节点尺寸',
  NoteAdd: '添加注释',
  NoteChange: '更改注释',
  NoteDelete: '删除注释',
  LayoutOrganize: '整理布局',
}

function isNote(node: WorkflowNode) {
  return getNodeKind(node.data.type) === 'note'
}

function tagFor(node: WorkflowNode | undefined, event: HistoryEvent): HistoryTag {
  if (!node) return { event }
  return {
    event,
    meta: { nodeId: node.id, nodeTitle: node.data.title },
  }
}

function dataChanged(before: WorkflowNode, after: WorkflowNode) {
  return JSON.stringify(before.data) !== JSON.stringify(after.data)
}

/**
 * Infer the Dify-style history event from a committed Graph pair.
 * Structural edits win over data, data wins over geometry.
 */
export function classifyHistoryEvent(before: WorkflowGraph, after: WorkflowGraph): HistoryTag {
  const prevNodes = indexById(before.nodes)
  const nextNodes = indexById(after.nodes)
  const added = after.nodes.filter((node) => !prevNodes.has(node.id))
  const removed = before.nodes.filter((node) => !nextNodes.has(node.id))

  if (added.length) {
    const primary = added[0]
    if (added.every(isNote) && !removed.length) return tagFor(primary, HistoryEvent.NoteAdd)
    return tagFor(primary, HistoryEvent.NodeAdd)
  }

  if (removed.length) {
    const primary = removed[0]
    if (removed.every(isNote)) return tagFor(primary, HistoryEvent.NoteDelete)
    return tagFor(primary, HistoryEvent.NodeDelete)
  }

  const prevEdges = new Set(before.edges.map((edge) => edge.id))
  const nextEdges = new Set(after.edges.map((edge) => edge.id))
  const addedEdges = after.edges.filter((edge) => !prevEdges.has(edge.id))
  const removedEdges = before.edges.filter((edge) => !nextEdges.has(edge.id))

  let typeNode: WorkflowNode | undefined
  let titleNode: WorkflowNode | undefined
  let descNode: WorkflowNode | undefined
  let noteNode: WorkflowNode | undefined
  let dataNode: WorkflowNode | undefined
  const moved: WorkflowNode[] = []
  const resized: WorkflowNode[] = []

  for (const node of after.nodes) {
    const prev = prevNodes.get(node.id)
    if (!prev) continue
    if (prev.data.type !== node.data.type) typeNode = node
    const titleChanged = prev.data.title !== node.data.title
    const descChanged = prev.data.desc !== node.data.desc
    if (titleChanged) titleNode = node
    if (descChanged) descNode = node
    if (dataChanged(prev, node)) {
      if (isNote(node)) noteNode = node
      else dataNode = node
    }
    if (prev.position.x !== node.position.x || prev.position.y !== node.position.y) {
      moved.push(node)
    }
    if (prev.width !== node.width || prev.height !== node.height) resized.push(node)
  }

  if (typeNode) return tagFor(typeNode, HistoryEvent.NodeChange)
  if (noteNode) return tagFor(noteNode, HistoryEvent.NoteChange)
  if (titleNode && onlyTitleChanged(prevNodes.get(titleNode.id), titleNode)) {
    return tagFor(titleNode, HistoryEvent.NodeTitleChange)
  }
  if (descNode && onlyDescChanged(prevNodes.get(descNode.id), descNode)) {
    return tagFor(descNode, HistoryEvent.NodeDescriptionChange)
  }
  if (dataNode) return tagFor(dataNode, HistoryEvent.NodeChange)

  const addedEdge = addedEdges[0]
  if (addedEdge && !removedEdges.length) {
    return tagFor(
      nextNodes.get(addedEdge.source) ?? nextNodes.get(addedEdge.target),
      HistoryEvent.NodeConnect,
    )
  }
  if (removedEdges.length) return { event: HistoryEvent.EdgeDelete }

  if (resized.length && !moved.length) return tagFor(resized[0], HistoryEvent.NodeResize)
  if (moved.length > 2) return { event: HistoryEvent.LayoutOrganize }
  if (moved.length) return tagFor(moved[0], HistoryEvent.NodeDragStop)
  if (resized.length) return tagFor(resized[0], HistoryEvent.NodeResize)

  return { event: HistoryEvent.NodeChange }
}

function onlyTitleChanged(before: WorkflowNode | undefined, after: WorkflowNode) {
  if (!before) return false
  return (
    before.data.title !== after.data.title &&
    JSON.stringify({ ...before.data, title: after.data.title }) === JSON.stringify(after.data)
  )
}

function onlyDescChanged(before: WorkflowNode | undefined, after: WorkflowNode) {
  if (!before) return false
  return (
    before.data.desc !== after.data.desc &&
    JSON.stringify({ ...before.data, desc: after.data.desc }) === JSON.stringify(after.data)
  )
}

/**
 * 面板 data 补丁的历史标签，对齐 Dify：配置字段不进历史，
 * 只记 title / desc / Note 非文本变更。返回 null 表示不记录。
 * Note 的 `text` 正文由 Lexical 自带 undo 管，text-only 补丁同样不记。
 */
export function classifyDataPatch(
  node: WorkflowNode | undefined,
  patch: Record<string, unknown>,
): HistoryTag | null {
  if (!node) return null
  const keys = Object.keys(patch)
  if (isNote(node)) {
    return keys.every((key) => key === 'text') ? null : tagFor(node, HistoryEvent.NoteChange)
  }
  if (keys.length === 1 && keys[0] === 'title') {
    return tagFor(node, HistoryEvent.NodeTitleChange)
  }
  if (keys.length === 1 && keys[0] === 'desc') {
    return tagFor(node, HistoryEvent.NodeDescriptionChange)
  }
  return null
}

export function historyEventLabel(event?: HistoryEvent) {
  if (!event) return '会话开始'
  return EVENT_LABEL[event]
}

export function historyStepLabel(delta: number) {
  if (delta === 0) return '当前状态'
  if (delta > 0) return `${delta} 步前进`
  return `${-delta} 步后退`
}

export function historyItemLabel(item: HistoryListItem) {
  const base = historyEventLabel(item.event)
  const title =
    item.event === HistoryEvent.LayoutOrganize ? undefined : item.meta?.nodeTitle
  const titled = title ? `${title} ${base}` : base
  return `${titled} (${historyStepLabel(item.delta)})`
}

/** 列表用的宽松 tag：seed/首条状态可以没有事件，渲染成「会话开始」。 */
type HistoryEntryTag = { event?: HistoryEvent; meta?: HistoryEventMeta }

/** Future furthest-first, then current, then past newest-first — same order as Dify. */
export function listHistoryEntries(
  past: HistoryEntryTag[],
  current: HistoryEntryTag | undefined,
  future: HistoryEntryTag[],
): HistoryListItem[] {
  if (!past.length && !future.length) return []
  const items: HistoryListItem[] = []
  for (const [index, entry] of future.entries()) {
    items.push({
      delta: future.length - index,
      current: false,
      event: entry.event,
      meta: entry.meta,
    })
  }
  items.push({
    delta: 0,
    current: true,
    event: current?.event,
    meta: current?.meta,
  })
  // past 由新到旧列出，delta 依次为 -1、-2 …
  for (const [offset, entry] of [...past].reverse().entries()) {
    items.push({
      delta: -(offset + 1),
      current: false,
      event: entry.event,
      meta: entry.meta,
    })
  }
  return items
}
