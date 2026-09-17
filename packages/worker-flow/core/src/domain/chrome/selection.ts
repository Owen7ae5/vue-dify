/**
 * 框选手势与命令打谁。三种「选中」不是同一个东西：
 * Click（`clickedNodeId`）、面板目标、Vue Flow `node.selected`。
 * Copy / Delete 的优先级在这里解析，composable 只执行。
 */
import { BOX_SELECT_THRESHOLD } from '@mg/worker-flow-core/constants/workflow'
import {
  nodeAbsolutePosition,
  nodeOccupiedHeight,
  nodeOccupiedWidth,
} from '@mg/worker-flow-core/domain/canvas/layout'
import type { WorkflowNode, XYPosition } from '@mg/worker-flow-core/types/workflow'

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function autoPanVelocity(value: number, min: number, max: number) {
  if (value < min) return clamp(Math.abs(value - min), 1, min) / min
  if (value > max) return -clamp(Math.abs(value - max), 1, min) / min
  return 0
}

export function selectionAutoPan(
  pointer: XYPosition,
  bounds: { width: number; height: number },
  speed = 15,
  edge = 40,
): XYPosition {
  return {
    x: autoPanVelocity(pointer.x, edge, bounds.width - edge) * speed,
    y: autoPanVelocity(pointer.y, edge, bounds.height - edge) * speed,
  }
}

export function selectionRectFromPoints(start: XYPosition, end: XYPosition) {
  return {
    startX: start.x,
    startY: start.y,
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
}

export function isBoxSelectGesture(
  size: { width: number; height: number } | null | undefined,
  threshold = BOX_SELECT_THRESHOLD,
) {
  if (!size) return false
  return size.width >= threshold || size.height >= threshold
}

export const BoxSelectEnd = {
  paneClick: 'pane-click',
  multiSelect: 'multi-select',
  empty: 'empty',
} as const

export type BoxSelectEnd = (typeof BoxSelectEnd)[keyof typeof BoxSelectEnd]

/**
 * 拖得不够大当成点空白（清选中）；框到了节点才是多选；空框结束不改 Click。
 * 框选过程也不卸 Click——三种选中拆开，Copy / Delete 仍优先打框选。
 * 不要把小幅拖动当成框选，否则单击空白会留下残框。
 */

/** 点空白才清 Click。有幽灵节点或刚选中时，落点那次 pane-click 不能把 Click 冲掉。 */
export function shouldClearClickOnPaneClick(input: {
  hasCandidate: boolean
  suppressPaneClick: boolean
}) {
  return !input.hasCandidate && !input.suppressPaneClick
}

/**
 * 用户关栏（× / Esc）才清 Click。右键 / Insert Note 会先把 `panelOpen` 关掉，
 * 那次关合是被动的，不能再清 Click。
 */
export function shouldClearClickOnPanelClose(panelOpen: boolean) {
  return panelOpen
}
export function resolveBoxSelectEnd(
  size: { width: number; height: number } | null | undefined,
  selectedCount: number,
  threshold = BOX_SELECT_THRESHOLD,
): BoxSelectEnd {
  if (!isBoxSelectGesture(size, threshold)) return BoxSelectEnd.paneClick
  return selectedCount > 0 ? BoxSelectEnd.multiSelect : BoxSelectEnd.empty
}

export function isActiveMultiSelection(selectionActive: boolean, selectedCount: number) {
  return selectionActive && selectedCount > 0
}

/**
 * 容器子节点不进框选。Vue Flow 按绝对包围盒相交，扫到迭代 / 循环时会把
 * 内部节点一起算进去；多选只打顶层，子节点只单击。
 */
export function isBoxSelectable(node: Pick<WorkflowNode, 'parentNode'>) {
  return !node.parentNode
}

export function filterBoxSelectIds(nodes: readonly WorkflowNode[], hitIds: readonly string[]) {
  const hits = new Set(hitIds)
  const ids: string[] = []
  for (const node of nodes) {
    if (!hits.has(node.id) || !isBoxSelectable(node)) continue
    ids.push(node.id)
  }
  return ids
}

export const ContextMenuKind = {
  selection: 'selection',
  pane: 'pane',
  node: 'node',
  edge: 'edge',
} as const

export type ContextMenuKind = (typeof ContextMenuKind)[keyof typeof ContextMenuKind]

export function selectionBounds(nodes: WorkflowNode[]) {
  const selected = nodes.filter((node) => node.selected)
  if (!selected.length) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const node of selected) {
    const origin = nodeAbsolutePosition(nodes, node)
    const right = origin.x + nodeOccupiedWidth(node)
    const bottom = origin.y + nodeOccupiedHeight(node)
    minX = Math.min(minX, origin.x)
    minY = Math.min(minY, origin.y)
    maxX = Math.max(maxX, right)
    maxY = Math.max(maxY, bottom)
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export function isPointInRect(
  point: XYPosition,
  rect: { x: number; y: number; width: number; height: number },
) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  )
}

/**
 * 右键菜单种类。多选还在且点在选区 / 已选节点上，出的是选区菜单，不是单节点菜单。
 * 点边永远是边菜单，避免把节点选中拆掉。
 */
export function resolveContextMenu(input: {
  at: 'pane' | 'selection' | 'node' | 'edge'
  selectionActive: boolean
  nodeSelected?: boolean
  point?: XYPosition
  box?: { x: number; y: number; width: number; height: number } | null
}): ContextMenuKind {
  if (input.at === 'selection') return ContextMenuKind.selection
  if (input.at === 'edge') return ContextMenuKind.edge
  if (input.at === 'node' && input.selectionActive && input.nodeSelected) {
    return ContextMenuKind.selection
  }
  if (
    input.at === 'pane' &&
    input.selectionActive &&
    input.point &&
    input.box &&
    isPointInRect(input.point, input.box)
  ) {
    return ContextMenuKind.selection
  }
  return input.at === 'node' ? ContextMenuKind.node : ContextMenuKind.pane
}

export type CommandFocus = {
  boxedIds: readonly string[]
  menuNodeId: string | null
  clickedNodeId: string | null
  selectedNodeId: string | null
}

export type RemoveFocus = CommandFocus & {
  selectedEdgeIds: readonly string[]
}

export const ClickAfterRemove = {
  preserve: 'preserve',
  clear: 'clear',
} as const

export type ClickAfterRemove = (typeof ClickAfterRemove)[keyof typeof ClickAfterRemove]

/** 框选 → 菜单 → Click → 面板。无框选时 Copy 打 Click，不要只看面板。 */
export function resolveCopyTargets(focus: CommandFocus): string[] {
  if (focus.boxedIds.length) return [...focus.boxedIds]
  const id = focus.menuNodeId ?? focus.clickedNodeId ?? focus.selectedNodeId
  return id ? [id] : []
}

/** 有选中边时 Delete 只删边。点连线不拆节点选中，避免连节点一起删掉。 */
export function resolveRemoveTargets(focus: RemoveFocus): {
  nodeIds: string[]
  edgeIds: string[]
} {
  if (focus.selectedEdgeIds.length) {
    return { nodeIds: [], edgeIds: [...focus.selectedEdgeIds] }
  }
  return {
    nodeIds: resolveCopyTargets(focus),
    edgeIds: [],
  }
}

/** 删的不是当前 Click 就保留它；删到了才清空，交给 `apply(next, null)`。 */
export function clickAfterRemove(
  clickedNodeId: string | null,
  removedNodeIds: readonly string[],
): ClickAfterRemove {
  if (clickedNodeId && !removedNodeIds.includes(clickedNodeId)) return ClickAfterRemove.preserve
  return ClickAfterRemove.clear
}

/** 撤销后 Click 仍独立：节点还在图里就留着，否则才回落到面板目标。 */
export function clickAfterRestore(input: {
  clickedNodeId: string | null
  liveNodeIds: Iterable<string>
  fallbackId: string | null
}): string | null {
  if (!input.clickedNodeId) return input.clickedNodeId
  for (const id of input.liveNodeIds) {
    if (id === input.clickedNodeId) return input.clickedNodeId
  }
  return input.fallbackId
}
