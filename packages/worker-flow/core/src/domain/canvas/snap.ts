/**
 * 拖拽吸附。只对单个根生效；框选多个时关闭，避免一组里互相拉扯。
 * 坐标用 `computedPosition`（绝对），子节点相对坐标不能拿来和兄弟比。
 * 被拖根的子孙、父容器本身都不进对照盒，否则会吸到自己身上。
 */
import {
  nodeAbsolutePosition,
  nodeOccupiedHeight,
  nodeOccupiedWidth,
} from '@mg/worker-flow-core/domain/canvas/layout'
import { getNodeKind } from '@mg/worker-flow-core/domain/node-rules'
import type { BlockEnum, WorkflowNode, XYPosition } from '@mg/worker-flow-core/types/workflow'

export type SnapSourceNode = {
  id: string
  position: XYPosition
  width?: number
  height?: number
  parentNode?: string
  data: { type: BlockEnum }
  dimensions?: { width: number; height: number }
  computedPosition?: XYPosition
}

export type SnapBox = {
  id: string
  x: number
  y: number
  w: number
  h: number
}

export type HelperLine = {
  axis: 'x' | 'y'
  value: number
  start: number
  end: number
}

export type SnapResult = {
  dx: number
  dy: number
  lines: HelperLine[]
}

const ANCHORS = [0] as const

function xAnchor(box: SnapBox, t: number) {
  return box.x + box.w * t
}

function yAnchor(box: SnapBox, t: number) {
  return box.y + box.h * t
}

function asLayoutNode(node: SnapSourceNode): WorkflowNode {
  return node as WorkflowNode
}

function measuredSide(value: unknown, fallback: number) {
  return typeof value === 'number' && value > 0 ? value : fallback
}

function nodeOrigin(byId: Map<string, SnapSourceNode>, node: SnapSourceNode): XYPosition {
  if (node.computedPosition) {
    return { x: node.computedPosition.x, y: node.computedPosition.y }
  }
  return nodeAbsolutePosition([], node as WorkflowNode, byId as Map<string, WorkflowNode>)
}

function isResizable(node: SnapSourceNode) {
  const kind = getNodeKind(node.data.type)
  return kind === 'container' || kind === 'note'
}

function toBox(byId: Map<string, SnapSourceNode>, node: SnapSourceNode): SnapBox {
  const layoutNode = asLayoutNode(node)
  const origin = nodeOrigin(byId, node)
  return {
    id: node.id,
    x: origin.x,
    y: origin.y,
    w: isResizable(node)
      ? measuredSide(node.dimensions?.width ?? node.width, nodeOccupiedWidth(layoutNode))
      : nodeOccupiedWidth(layoutNode),
    h: measuredSide(node.dimensions?.height ?? node.height, nodeOccupiedHeight(layoutNode)),
  }
}

function isUnderDragged(
  node: SnapSourceNode,
  draggedIds: Set<string>,
  byId: Map<string, SnapSourceNode>,
) {
  let parentId = node.parentNode
  while (parentId) {
    if (draggedIds.has(parentId)) return true
    parentId = byId.get(parentId)?.parentNode
  }
  return false
}

/** 真正在动的根。子节点若父也在拖拽集合里，跟父走，不当独立吸附源。 */
export function movingDragNodes(dragged: SnapSourceNode[]) {
  const draggedIds = new Set(dragged.map((node) => node.id))
  return dragged.filter((node) => !node.parentNode || !draggedIds.has(node.parentNode))
}

/** 对照盒只取同一父级。跨容器对齐没有意义，容器壳也不该被内部拖拽吸走。 */
export function otherBoxes(
  nodes: SnapSourceNode[],
  dragged: SnapSourceNode[],
  byId: Map<string, SnapSourceNode>,
) {
  const draggedIds = new Set(dragged.map((node) => node.id))
  const movers = movingDragNodes(dragged)
  const scope = movers[0]?.parentNode
  const parentIds = new Set(
    movers.map((node) => node.parentNode).filter((id): id is string => Boolean(id)),
  )
  return nodes
    .filter((node) => {
      if (
        draggedIds.has(node.id) ||
        parentIds.has(node.id) ||
        isUnderDragged(node, draggedIds, byId)
      )
        return false
      return node.parentNode === scope
    })
    .map((node) => toBox(byId, node))
}

function nearbyBoxes(moving: SnapBox[], others: SnapBox[], threshold: number) {
  return others.filter((other) =>
    moving.some((box) => {
      const xHit = rangeOverlap(box.x, box.x + box.w, other.x, other.x + other.w, threshold)
      const yHit = rangeOverlap(box.y, box.y + box.h, other.y, other.y + other.h, threshold)
      return xHit || yHit
    }),
  )
}

type SnapHit = {
  delta: number
  along: number
  box: SnapBox
  other: SnapBox
  from: number
  to: number
}

function rangeOverlap(a1: number, a2: number, b1: number, b2: number, pad: number) {
  return a1 < b2 + pad && b1 < a2 + pad
}

function rangeGap(a1: number, a2: number, b1: number, b2: number) {
  if (a2 < b1) return b1 - a2
  if (b2 < a1) return a1 - b2
  return 0
}

function betterHit(current: SnapHit | null, next: SnapHit, threshold: number) {
  if (Math.abs(next.delta) > threshold) return current
  if (!current) return next
  if (next.along < current.along - 0.01) return next
  if (next.along > current.along + 0.01) return current
  const closer = Math.abs(next.delta) - Math.abs(current.delta)
  if (closer < -0.01) return next
  if (closer > 0.01) return current
  return current
}

function bestHit(
  moving: SnapBox[],
  others: SnapBox[],
  threshold: number,
  axis: HelperLine['axis'],
) {
  const anchor = axis === 'x' ? xAnchor : yAnchor
  let best: SnapHit | null = null
  for (const box of moving) {
    for (const other of others) {
      const corridor =
        axis === 'x'
          ? rangeOverlap(box.x, box.x + box.w, other.x, other.x + other.w, threshold)
          : rangeOverlap(box.y, box.y + box.h, other.y, other.y + other.h, threshold)
      if (!corridor) continue
      const along =
        axis === 'x'
          ? rangeGap(box.y, box.y + box.h, other.y, other.y + other.h)
          : rangeGap(box.x, box.x + box.w, other.x, other.x + other.w)
      for (const t of ANCHORS) {
        best = betterHit(
          best,
          {
            delta: anchor(other, t) - anchor(box, t),
            along,
            box,
            other,
            from: t,
            to: t,
          },
          threshold,
        )
      }
    }
  }
  return best
}

const LINE_EPS = 0.51

function collectAlignedLines(moved: SnapBox[], others: SnapBox[]): HelperLine[] {
  const lines: HelperLine[] = []
  const seen = new Set<string>()

  function add(axis: HelperLine['axis'], value: number, start: number, end: number) {
    const key = `${axis}:${value.toFixed(2)}`
    if (seen.has(key)) return
    seen.add(key)
    lines.push({ axis, value, start, end })
  }

  for (const box of moved) {
    for (const t of ANCHORS) {
      const xValue = xAnchor(box, t)
      const xAligned = others.filter((other) => Math.abs(xAnchor(other, t) - xValue) <= LINE_EPS)
      if (xAligned.length) {
        // ponytail:  采用增量最小值/最大值计算，而不是展开运算符
        let xMin = box.y
        let xMax = box.y + box.h
        for (const other of xAligned) {
          if (other.y < xMin) xMin = other.y
          if (other.y + other.h > xMax) xMax = other.y + other.h
        }
        add('x', xValue, xMin, xMax)
      }
      const yValue = yAnchor(box, t)
      const yAligned = others.filter((other) => Math.abs(yAnchor(other, t) - yValue) <= LINE_EPS)
      if (yAligned.length) {
        // ponytail: 采用增量最小值/最大值计算，而不是展开运算符
        let yMin = box.x
        let yMax = box.x + box.w
        for (const other of yAligned) {
          if (other.x < yMin) yMin = other.x
          if (other.x + other.w > yMax) yMax = other.x + other.w
        }
        add('y', yValue, yMin, yMax)
      }
    }
  }
  return lines
}

export type SnapDragCache = {
  otherBoxes: SnapBox[]
}

/** 每帧算 dx/dy 和辅助线。`threshold <= 0` 或多人同拖都直接放行。 */
export function snapDrag(
  nodes: SnapSourceNode[],
  dragged: SnapSourceNode[],
  threshold: number,
  cache?: SnapDragCache,
): SnapResult {
  if (dragged.length !== 1 || threshold <= 0) {
    return { dx: 0, dy: 0, lines: [] }
  }
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const moving = movingDragNodes(dragged).map((node) => toBox(byId, node))
  const others = nearbyBoxes(
    moving,
    cache?.otherBoxes ?? otherBoxes(nodes, dragged, byId),
    threshold,
  )
  if (!moving.length || !others.length) {
    return { dx: 0, dy: 0, lines: [] }
  }
  const xHit = bestHit(moving, others, threshold, 'x')
  const yHit = bestHit(moving, others, threshold, 'y')
  const dx = xHit?.delta ?? 0
  const dy = yHit?.delta ?? 0
  if (!xHit && !yHit) return { dx: 0, dy: 0, lines: [] }
  const moved = moving.map((box) => ({ ...box, x: box.x + dx, y: box.y + dy }))
  return { dx, dy, lines: collectAlignedLines(moved, others) }
}
