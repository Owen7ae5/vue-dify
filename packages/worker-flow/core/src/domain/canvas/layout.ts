import {
  ANCHOR_SIZE,
  CONTAINER_HEIGHT,
  CONTAINER_PADDING,
  CONTAINER_WIDTH,
  CUSTOM_NODE,
  NODE_HEIGHT,
  NODE_WIDTH,
  NOTE_HEIGHT,
  NOTE_WIDTH,
  X_OFFSET,
  Y_OFFSET,
} from '@mg/worker-flow-core/constants/workflow'
import {
  getDefaultNodeData,
  getNodeKind,
  getSourceHandles,
  type NodeRules,
} from '@mg/worker-flow-core/domain/node-rules'
import { edgeTargetsBySource } from '@mg/worker-flow-core/domain/graph/core'
import { nodeListLength } from '@mg/worker-flow-core/types/node-data'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph, WorkflowNode, XYPosition } from '@mg/worker-flow-core/types/workflow'

export type LayoutDirection = 'horizontal' | 'vertical'

type Box = { x: number; y: number; w: number; h: number }

export const TITLE_HANDLE_OFFSET = 24
const NODE_PADDING_Y = 12
const NODE_HEADER_HEIGHT = 24
const NODE_SECTION_GAP = 10
const BRANCH_ROW_HEIGHT = 22
const BRANCH_ROW_GAP = 8

export function branchBlockHeight(count: number) {
  if (count <= 0) return 0
  return count * BRANCH_ROW_HEIGHT + Math.max(0, count - 1) * BRANCH_ROW_GAP
}

export function sourceHandleOffsetY(node: WorkflowNode, handleId?: string, rules?: NodeRules) {
  const handles = getSourceHandles(node.data, rules)
  if (handles.length <= 1) return TITLE_HANDLE_OFFSET
  const wanted = handleId ?? handles[0]?.id
  const index = Math.max(
    0,
    handles.findIndex((item) => item.id === wanted),
  )
  const rows = branchBlockHeight(handles.length)
  const branchesTop = nodeOccupiedHeight(node, rules) - NODE_PADDING_Y - rows
  return branchesTop + index * (BRANCH_ROW_HEIGHT + BRANCH_ROW_GAP) + BRANCH_ROW_HEIGHT / 2
}

export function sourceHandleOffsetX(node: WorkflowNode, _handleId?: string, rules?: NodeRules) {
  return nodeOccupiedWidth(node, rules) / 2
}

export function nodeOccupiedWidth(node: WorkflowNode, rules?: NodeRules) {
  const kind = getNodeKind(node.data.type, rules)
  if (kind === 'container') return node.width ?? CONTAINER_WIDTH
  if (kind === 'anchor') return node.width ?? ANCHOR_SIZE
  if (kind === 'note') return node.width ?? NOTE_WIDTH
  return NODE_WIDTH
}

export function nodeAbsolutePosition(
  nodes: WorkflowNode[],
  node: WorkflowNode,
  byId?: Map<string, WorkflowNode>,
): XYPosition {
  let x = node.position.x
  let y = node.position.y
  let parentId = node.parentNode
  while (parentId) {
    const parent = byId?.get(parentId) ?? nodes.find((item) => item.id === parentId)
    if (!parent) break
    x += parent.position.x
    y += parent.position.y
    parentId = parent.parentNode
  }
  return { x, y }
}

function estimatedAutoHeight(node: WorkflowNode, rules?: NodeRules) {
  const handles = getSourceHandles(node.data, rules)
  if (handles.length > 1) {
    return (
      NODE_PADDING_Y * 2 + NODE_HEADER_HEIGHT + NODE_SECTION_GAP + branchBlockHeight(handles.length)
    )
  }
  const chips = nodeListLength(node.data, 'variables') + nodeListLength(node.data, 'outputs')
  if (chips > 2) {
    const rows = Math.ceil(chips / 2)
    return 24 + 24 + 10 + rows * 24 + Math.max(0, rows - 1) * 6
  }
  return NODE_HEIGHT
}

export function nodeOccupiedHeight(node: WorkflowNode, rules?: NodeRules) {
  const kind = getNodeKind(node.data.type, rules)
  if (kind === 'container') return node.height ?? CONTAINER_HEIGHT
  if (kind === 'anchor') return node.height ?? ANCHOR_SIZE
  if (kind === 'note') return node.height ?? NOTE_HEIGHT
  const estimated = estimatedAutoHeight(node, rules)
  if (kind === 'unknown') return estimated
  if (typeof node.height === 'number') return Math.max(node.height, estimated)
  return estimated
}

export function insertedNodeSize(type: BlockEnum, rules?: NodeRules) {
  const kind = getNodeKind(type, rules)
  if (kind === 'container') return { width: CONTAINER_WIDTH, height: CONTAINER_HEIGHT }
  if (kind === 'note') return { width: NOTE_WIDTH, height: NOTE_HEIGHT }
  return {
    width: NODE_WIDTH,
    height: nodeOccupiedHeight(
      {
        id: 'size',
        type: CUSTOM_NODE,
        position: { x: 0, y: 0 },
        data: getDefaultNodeData(type, rules),
      },
      rules,
    ),
  }
}

function nodeBox(node: WorkflowNode, rules?: NodeRules): Box {
  return {
    x: node.position.x,
    y: node.position.y,
    w: nodeOccupiedWidth(node, rules),
    h: nodeOccupiedHeight(node, rules),
  }
}

function boxesOverlap(a: Box, b: Box) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

function collectFrom(outgoing: Map<string, string[]>, startId: string) {
  const ids = new Set<string>()
  const stack = [startId]
  while (stack.length) {
    const id = stack.pop()
    if (!id || ids.has(id)) continue
    ids.add(id)
    const next = outgoing.get(id)
    if (next) for (const target of next) stack.push(target)
  }
  return ids
}

export function collectDownstreamIds(graph: WorkflowGraph, startId: string) {
  return collectFrom(edgeTargetsBySource(graph.edges), startId)
}

function applyShift(graph: WorkflowGraph, ids: Set<string>, dx: number, dy = 0): WorkflowGraph {
  if (dx === 0 && dy === 0) return graph
  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      if (!ids.has(node.id)) return node
      if (node.parentNode && ids.has(node.parentNode)) return node
      return {
        ...node,
        position: { x: node.position.x + dx, y: node.position.y + dy },
      }
    }),
  }
}

export function layoutForEdgeInsert(
  graph: WorkflowGraph,
  source: WorkflowNode,
  target: WorkflowNode,
  inserted: { width: number; height: number },
  direction: LayoutDirection = 'horizontal',
  rules?: NodeRules,
): { graph: WorkflowGraph; position: XYPosition } {
  if (direction === 'vertical') {
    const position = {
      x: target.position.x,
      y: source.position.y + nodeOccupiedHeight(source, rules) + Y_OFFSET,
    }
    const insertedBox = {
      x: position.x,
      y: position.y,
      w: inserted.width,
      h: inserted.height,
    }
    const parentId = source.parentNode ?? null
    const outgoing = edgeTargetsBySource(graph.edges)
    const ids = collectFrom(outgoing, target.id)

    for (const node of graph.nodes) {
      if (node.id === source.id) continue
      if ((node.parentNode ?? null) !== parentId) continue
      if (ids.has(node.id)) continue
      if (!boxesOverlap(insertedBox, nodeBox(node, rules))) continue
      for (const id of collectFrom(outgoing, node.id)) ids.add(id)
    }

    let dy = 0
    for (const node of graph.nodes) {
      if (!ids.has(node.id)) continue
      if (node.parentNode && ids.has(node.parentNode)) continue
      dy = Math.max(dy, insertedBox.y + insertedBox.h + Y_OFFSET - node.position.y)
    }

    return { position, graph: applyShift(graph, ids, 0, dy) }
  }

  const position = {
    x: source.position.x + nodeOccupiedWidth(source, rules) + X_OFFSET,
    y: target.position.y,
  }
  const insertedBox = {
    x: position.x,
    y: position.y,
    w: inserted.width,
    h: inserted.height,
  }
  const parentId = source.parentNode ?? null
  const outgoing = edgeTargetsBySource(graph.edges)
  const ids = collectFrom(outgoing, target.id)

  for (const node of graph.nodes) {
    if (node.id === source.id) continue
    if ((node.parentNode ?? null) !== parentId) continue
    if (ids.has(node.id)) continue
    if (!boxesOverlap(insertedBox, nodeBox(node, rules))) continue
    for (const id of collectFrom(outgoing, node.id)) ids.add(id)
  }

  let dx = 0
  for (const node of graph.nodes) {
    if (!ids.has(node.id)) continue
    if (node.parentNode && ids.has(node.parentNode)) continue
    dx = Math.max(dx, insertedBox.x + insertedBox.w + X_OFFSET - node.position.x)
  }

  return { position, graph: applyShift(graph, ids, dx) }
}

export function findFreePosition(
  graph: WorkflowGraph,
  source: WorkflowNode,
  size: { width: number; height: number },
  handleId?: string,
  direction: LayoutDirection = 'horizontal',
  rules?: NodeRules,
): XYPosition {
  const stepX = NODE_WIDTH + X_OFFSET
  const stepY = NODE_HEIGHT + Y_OFFSET
  const parentId = source.parentNode ?? null
  const others = graph.nodes.filter(
    (node) => node.id !== source.id && (node.parentNode ?? null) === parentId,
  )
  const minX = parentId ? CONTAINER_PADDING.left : Number.NEGATIVE_INFINITY
  const minY = parentId ? CONTAINER_PADDING.top : Number.NEGATIVE_INFINITY

  const isFree = (position: XYPosition) => {
    if (position.x < minX || position.y < minY) return false
    const box = { x: position.x, y: position.y, w: size.width, h: size.height }
    return others.every((node) => !boxesOverlap(box, nodeBox(node, rules)))
  }

  if (direction === 'vertical') {
    const preferred = {
      x: source.position.x + sourceHandleOffsetX(source, handleId, rules) - size.width / 2,
      y: source.position.y + nodeOccupiedHeight(source, rules) + Y_OFFSET,
    }

    if (isFree(preferred)) return preferred

    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 6; col++) {
        if (col === 0 && row === 0) continue
        const next = {
          x: preferred.x + col * stepX,
          y: preferred.y + row * stepY,
        }
        if (isFree(next)) return next
      }
    }

    const rightmost = others.reduce(
      (max, node) => Math.max(max, node.position.x + nodeOccupiedWidth(node, rules)),
      preferred.x,
    )
    return { x: rightmost + X_OFFSET, y: preferred.y }
  }

  const preferred = {
    x: source.position.x + nodeOccupiedWidth(source, rules) + X_OFFSET,
    y: source.position.y + sourceHandleOffsetY(source, handleId, rules) - TITLE_HANDLE_OFFSET,
  }

  if (isFree(preferred)) return preferred

  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 10; row++) {
      if (col === 0 && row === 0) continue
      const next = {
        x: preferred.x + col * stepX,
        y: preferred.y + row * stepY,
      }
      if (isFree(next)) return next
    }
  }

  const lowest = others.reduce(
    (max, node) => Math.max(max, node.position.y + nodeOccupiedHeight(node, rules)),
    preferred.y,
  )
  return { x: preferred.x, y: lowest + Y_OFFSET }
}

export function findFreePositionBefore(
  graph: WorkflowGraph,
  target: WorkflowNode,
  size: { width: number; height: number },
  direction: LayoutDirection = 'horizontal',
  rules?: NodeRules,
): XYPosition {
  const stepX = NODE_WIDTH + X_OFFSET
  const stepY = NODE_HEIGHT + Y_OFFSET
  const parentId = target.parentNode ?? null
  const others = graph.nodes.filter(
    (node) => node.id !== target.id && (node.parentNode ?? null) === parentId,
  )
  const minX = parentId ? CONTAINER_PADDING.left : Number.NEGATIVE_INFINITY
  const minY = parentId ? CONTAINER_PADDING.top : Number.NEGATIVE_INFINITY
  const isFree = (position: XYPosition) => {
    if (position.x < minX || position.y < minY) return false
    const box = { x: position.x, y: position.y, w: size.width, h: size.height }
    return others.every((node) => !boxesOverlap(box, nodeBox(node, rules)))
  }

  if (direction === 'vertical') {
    const preferred = {
      x: target.position.x,
      y: target.position.y - size.height - Y_OFFSET,
    }
    const start = {
      x: Math.max(preferred.x, minX),
      y: Math.max(preferred.y, minY),
    }
    if (isFree(start)) return start

    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 6; col++) {
        if (col === 0 && row === 0) continue
        const next = {
          x: start.x + col * stepX,
          y: start.y - row * stepY,
        }
        if (isFree(next)) return next
      }
    }

    const rightmost = others.reduce(
      (max, node) => Math.max(max, node.position.x + nodeOccupiedWidth(node, rules)),
      start.x,
    )
    return { x: rightmost + X_OFFSET, y: start.y }
  }

  const preferred = {
    x: target.position.x - size.width - X_OFFSET,
    y: target.position.y,
  }
  const start = {
    x: Math.max(preferred.x, minX),
    y: Math.max(preferred.y, minY),
  }
  if (isFree(start)) return start

  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 10; row++) {
      if (col === 0 && row === 0) continue
      const next = {
        x: start.x - col * stepX,
        y: start.y + row * stepY,
      }
      if (isFree(next)) return next
    }
  }

  const lowest = others.reduce(
    (max, node) => Math.max(max, node.position.y + nodeOccupiedHeight(node, rules)),
    start.y,
  )
  return { x: start.x, y: lowest + Y_OFFSET }
}

export function findFreeGroupOffset(
  graph: WorkflowGraph,
  nodes: WorkflowNode[],
  direction: LayoutDirection = 'horizontal',
  rules?: NodeRules,
): XYPosition {
  if (!nodes.length) return { x: 0, y: 0 }

  const width =
    Math.max(...nodes.map((node) => node.position.x + nodeOccupiedWidth(node, rules))) -
    Math.min(...nodes.map((node) => node.position.x))
  const height =
    Math.max(...nodes.map((node) => node.position.y + nodeOccupiedHeight(node, rules))) -
    Math.min(...nodes.map((node) => node.position.y))
  const stepX = width + X_OFFSET
  const stepY = height + Y_OFFSET

  const collides = (dx: number, dy: number) =>
    nodes.some((node) => {
      const box = {
        x: node.position.x + dx,
        y: node.position.y + dy,
        w: nodeOccupiedWidth(node, rules),
        h: nodeOccupiedHeight(node, rules),
      }
      const parentId = node.parentNode ?? null
      return graph.nodes.some(
        (other) =>
          (other.parentNode ?? null) === parentId && boxesOverlap(box, nodeBox(other, rules)),
      )
    })

  if (direction === 'vertical') {
    for (let row = 1; row < 8; row++) {
      if (!collides(0, row * stepY)) return { x: 0, y: row * stepY }
    }
    for (let col = 1; col < 8; col++) {
      if (!collides(col * stepX, 0)) return { x: col * stepX, y: 0 }
      if (!collides(col * stepX, stepY)) return { x: col * stepX, y: stepY }
    }
    return { x: stepX, y: stepY }
  }

  for (let col = 1; col < 8; col++) {
    if (!collides(col * stepX, 0)) return { x: col * stepX, y: 0 }
  }
  for (let row = 1; row < 8; row++) {
    if (!collides(0, row * stepY)) return { x: 0, y: row * stepY }
    if (!collides(stepX, row * stepY)) return { x: stepX, y: row * stepY }
  }
  return { x: stepX, y: stepY }
}
