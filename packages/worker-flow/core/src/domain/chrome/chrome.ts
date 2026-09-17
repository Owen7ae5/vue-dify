/**
 * 画布 chrome 谓词。Click / 菜单 / 选择器钉住决定「+」和 More 是否钉在节点上，
 * 不要用 Vue Flow `node.selected`——框选会点亮一堆节点，但 Click 没变。
 */
import { selectorPinnedId } from '@mg/worker-flow-core/domain/chrome/selector'
import type { SelectorMode } from '@mg/worker-flow-core/domain/chrome/selector'

/** 交互态快照。框选中 `boxSelecting` 为真时边的 + 必须藏起来，避免拖框误点。 */
export type ChromeState = {
  clickedNodeId: string | null
  hoveredNodeId: string | null
  draggingNodeId: string | null
  hoveredEdgeId: string | null
  insertEdgeId: string | null
  selectorNodeId: string | null
  menuNodeId: string | null
  menuEdgeId: string | null
  boxSelecting: boolean
}

export type ChromeEdge = {
  id: string
  source: string
  target: string
  selected?: boolean
  hovering?: boolean
}

export const SelectorPlacement = {
  right: 'right',
  left: 'left',
} as const

export type SelectorPlacement = (typeof SelectorPlacement)[keyof typeof SelectorPlacement]

export const DEFAULT_SELECTOR_OFFSET = 5

export type SelectorAnchor = {
  x: number
  y: number
  width: number
  height: number
  offset?: number
  placement: SelectorPlacement
}

export function isSelectorAnchor(
  value: { x: number; y: number } | SelectorAnchor | undefined,
): value is SelectorAnchor {
  return Boolean(value && 'width' in value && 'placement' in value)
}

export function selectorAnchorFromRect(
  rect: { x: number; y: number; width: number; height: number },
  input: { offset?: number; placement?: SelectorPlacement } = {},
): SelectorAnchor {
  return {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    ...(input.offset == null ? {} : { offset: input.offset }),
    placement: input.placement ?? SelectorPlacement.right,
  }
}

export function candidateOverlayStyle(screen: { x: number; y: number }, zoom: number) {
  return {
    left: `${screen.x}px`,
    top: `${screen.y}px`,
    transform: `scale(${zoom})`,
    transformOrigin: '0 0' as const,
  }
}

export function isClickedNode(state: ChromeState, id: string) {
  return state.clickedNodeId === id
}

export function isMenuNode(state: ChromeState, id: string) {
  return state.menuNodeId === id
}

export function isNodeLit(state: ChromeState, id: string) {
  return state.hoveredNodeId === id || state.draggingNodeId === id || isMenuNode(state, id)
}

/** More 钉在 Click 或打开菜单的节点上，不跟框选走。 */
export function shouldPinNodeMore(state: ChromeState, id: string) {
  return isClickedNode(state, id) || isMenuNode(state, id)
}

/** 「+」钉在 Click 或 after/before 选择器钉住的那一端。 */
export function shouldPinNodeAdd(state: ChromeState, id: string) {
  return isClickedNode(state, id) || state.selectorNodeId === id
}

export function activeSelectorNodeId(selector: {
  open: boolean
  mode: SelectorMode
  sourceId: string
  targetId: string
}): string | null {
  if (!selector.open) return null
  return selectorPinnedId(selector.mode, selector.sourceId, selector.targetId)
}

/** 边高亮：自身选中 / 悬停，或任一端点正在被 hover、拖、开菜单。点边不拆节点 Click。 */
export function isEdgeActive(state: ChromeState, edge: ChromeEdge) {
  return (
    Boolean(edge.selected) ||
    Boolean(edge.hovering) ||
    state.hoveredEdgeId === edge.id ||
    state.insertEdgeId === edge.id ||
    state.menuEdgeId === edge.id ||
    isNodeLit(state, edge.source) ||
    isNodeLit(state, edge.target)
  )
}

/** 框选中或该边菜单已开时不露 +，避免拖框 / 右键时误插入。 */
export function shouldShowEdgeAdd(state: ChromeState, edgeId: string, labelHover = false) {
  return (
    !state.boxSelecting &&
    state.menuEdgeId !== edgeId &&
    (labelHover || state.hoveredEdgeId === edgeId || state.insertEdgeId === edgeId)
  )
}

export function isEdgeHoverSurface(target: { closest?: (selector: string) => unknown } | null) {
  return Boolean(target?.closest?.('[data-edge-add], .vue-flow__edge'))
}

/**
 * 屏幕锚定浮层打开时锁滚轮平移/缩放，避免画布从浮层下挪开。
 * 含右键菜单与 BlockSelector（画布右键 → 添加节点会关掉 paneMenu 再开选择器）。
 */
export function locksCanvasScroll(input: {
  nodeMenu: unknown
  edgeMenu: unknown
  selectionMenu: unknown
  paneMenu: unknown
  selectorOpen: boolean
}) {
  return Boolean(
    input.nodeMenu ??
      input.edgeMenu ??
      input.selectionMenu ??
      input.paneMenu ??
      input.selectorOpen,
  )
}
