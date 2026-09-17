/**
 * 框选对齐 / 分布。只动选中的顶层根，容器子节点跟父走。
 * 对齐后若在另一轴交叠且压住，再推开，避免两个节点叠成一块。
 */
import { X_OFFSET, Y_OFFSET } from '@mg/worker-flow-core/constants/workflow'
import { assertPresent } from '@mg/worker-flow-core/domain/invariant'
import { nodeOccupiedHeight, nodeOccupiedWidth } from '@mg/worker-flow-core/domain/canvas/layout'
import type { NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import type { WorkflowGraph, WorkflowNode, XYPosition } from '@mg/worker-flow-core/types/workflow'

export const AlignKind = {
  left: 'left',
  center: 'center',
  right: 'right',
  top: 'top',
  middle: 'middle',
  bottom: 'bottom',
} as const

export type AlignKind = (typeof AlignKind)[keyof typeof AlignKind]

export const DistributeKind = {
  horizontal: 'horizontal',
  vertical: 'vertical',
} as const

export type DistributeKind = (typeof DistributeKind)[keyof typeof DistributeKind]

function boxOf(node: WorkflowNode, rules?: NodeRules) {
  return {
    x: node.position.x,
    y: node.position.y,
    w: nodeOccupiedWidth(node, rules),
    h: nodeOccupiedHeight(node, rules),
  }
}

function alignTargets(graph: WorkflowGraph, ids: string[]) {
  const idSet = new Set(ids)
  return graph.nodes.filter(
    (node) => idSet.has(node.id) && !(node.parentNode && idSet.has(node.parentNode)),
  )
}

function moveNodes(graph: WorkflowGraph, nextPositions: Map<string, XYPosition>): WorkflowGraph {
  if (!nextPositions.size) return graph
  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      const position = nextPositions.get(node.id)
      if (!position) return node
      return { ...node, position }
    }),
  }
}

function rangesOverlap(a0: number, a1: number, b0: number, b1: number) {
  return a0 < b1 && b0 < a1
}

type PlacedBox = { node: WorkflowNode; box: ReturnType<typeof boxOf> }

/** 把 item 沿 axis 推到 prev 之后，仅在两者在另一轴上有交叠且确实压住时才动。 */
function pushApart(
  prev: PlacedBox['box'],
  item: PlacedBox,
  axis: 'x' | 'y',
  gap: number,
  next: Map<string, XYPosition>,
) {
  const current = item.box
  const crosses =
    axis === 'y'
      ? rangesOverlap(current.x, current.x + current.w, prev.x, prev.x + prev.w)
      : rangesOverlap(current.y, current.y + current.h, prev.y, prev.y + prev.h)
  if (!crosses) return
  if (axis === 'y') {
    const minY = prev.y + prev.h + gap
    if (current.y >= minY) return
    current.y = minY
  } else {
    const minX = prev.x + prev.w + gap
    if (current.x >= minX) return
    current.x = minX
  }
  next.set(item.node.id, { x: current.x, y: current.y })
}

function separateOverlaps(
  boxes: PlacedBox[],
  axis: 'x' | 'y',
  gap: number,
  next: Map<string, XYPosition>,
) {
  const sorted = [...boxes].sort((a, b) => (axis === 'x' ? a.box.x - b.box.x : a.box.y - b.box.y))
  // 用游标持有前一个盒子，避免按下标回头取相邻项
  let prev: PlacedBox['box'] | null = null
  for (const item of sorted) {
    if (prev) pushApart(prev, item, axis, gap, next)
    prev = item.box
  }
}

function isHorizontalAlign(kind: AlignKind) {
  return kind === AlignKind.left || kind === AlignKind.center || kind === AlignKind.right
}

/** 少于 2 个根不动。对齐完再 `separateOverlaps`，否则中线对齐会互相盖住。 */
export function alignNodes(
  graph: WorkflowGraph,
  ids: string[],
  kind: AlignKind,
  rules?: NodeRules,
): WorkflowGraph {
  const targets = alignTargets(graph, ids)
  if (targets.length < 2) return graph

  const boxes = targets.map((node) => ({ node, box: boxOf(node, rules) }))
  const minX = Math.min(...boxes.map((item) => item.box.x))
  const maxRight = Math.max(...boxes.map((item) => item.box.x + item.box.w))
  const minY = Math.min(...boxes.map((item) => item.box.y))
  const maxBottom = Math.max(...boxes.map((item) => item.box.y + item.box.h))
  const midX = (minX + maxRight) / 2
  const midY = (minY + maxBottom) / 2

  const next = new Map<string, XYPosition>()
  for (const item of boxes) {
    if (kind === AlignKind.left) next.set(item.node.id, { x: minX, y: item.box.y })
    if (kind === AlignKind.center)
      next.set(item.node.id, { x: midX - item.box.w / 2, y: item.box.y })
    if (kind === AlignKind.right)
      next.set(item.node.id, { x: maxRight - item.box.w, y: item.box.y })
    if (kind === AlignKind.top) next.set(item.node.id, { x: item.box.x, y: minY })
    if (kind === AlignKind.middle)
      next.set(item.node.id, { x: item.box.x, y: midY - item.box.h / 2 })
    if (kind === AlignKind.bottom)
      next.set(item.node.id, { x: item.box.x, y: maxBottom - item.box.h })
    const position = next.get(item.node.id)
    if (position) {
      item.box.x = position.x
      item.box.y = position.y
    }
  }

  if (isHorizontalAlign(kind)) separateOverlaps(boxes, 'y', Y_OFFSET, next)
  else separateOverlaps(boxes, 'x', X_OFFSET, next)

  return moveNodes(graph, next)
}

/** 至少 3 个才分布。间隙不小于默认节点间距，挤在一起时按最小间距撑开。 */
export function distributeNodes(
  graph: WorkflowGraph,
  ids: string[],
  kind: DistributeKind,
  rules?: NodeRules,
): WorkflowGraph {
  const targets = alignTargets(graph, ids)
  if (targets.length < 3) return graph

  const boxes = targets.map((node) => ({ node, box: boxOf(node, rules) }))
  const horizontal = kind === DistributeKind.horizontal
  boxes.sort((a, b) => (horizontal ? a.box.x - b.box.x : a.box.y - b.box.y))

  // 上面 targets.length < 3 已提前返回，排序后的首尾元素必然存在
  const first = assertPresent(boxes[0], '排序后的首个盒子').box
  const last = assertPresent(boxes.at(-1), '排序后的末尾盒子').box
  const start = horizontal ? first.x : first.y
  const end = horizontal ? last.x + last.w : last.y + last.h
  const total = boxes.reduce((sum, item) => sum + (horizontal ? item.box.w : item.box.h), 0)
  const minGap = horizontal ? X_OFFSET : Y_OFFSET
  const gap = Math.max(minGap, (end - start - total) / (boxes.length - 1))

  const next = new Map<string, XYPosition>()
  let cursor = start
  for (const item of boxes) {
    next.set(item.node.id, horizontal ? { x: cursor, y: item.box.y } : { x: item.box.x, y: cursor })
    cursor += (horizontal ? item.box.w : item.box.h) + gap
  }
  return moveNodes(graph, next)
}
