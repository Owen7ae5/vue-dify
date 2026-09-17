/**
 * 右侧 Dock 分宽。节点栏可拖，Chrome 槽（环境变量等）固定宽。
 * Dock 浮在画布上，不挤可视区。
 *
 * 宽度是像素，不是视口百分比。上限 = 视口 − 预留画布 − Chrome 槽；
 * 节点栏永不低于 400px（窄屏时让预留画布，不压栏）。
 */
import { opensConfigPanel } from '@mg/worker-flow-core/domain/node-rules'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'

export const NODE_PANEL_MIN_WIDTH = 400
export const CHROME_SLOT_WIDTH = 400
export const RESERVED_CANVAS_WIDTH = 400
/** 视口尚未量到时的节点栏上限，与官方 Dify 一致。 */
export const NODE_PANEL_FALLBACK_MAX = 720
export const DEFAULT_EDITOR_VIEWPORT = 1280

export type NodePanelLayout = {
  min: number
  max: number
  width: number
}

export type DockPaneSizes = {
  spacer: number
  node: number
  chrome: number
  min: number
  max: number
  dock: number
  canvas: number
}

export function chromeSlotWidth(chromeSlotOpen: boolean) {
  return chromeSlotOpen ? CHROME_SLOT_WIDTH : 0
}

export function nodePanelMaxWidth(viewportWidth: number, chromeSlotOpen: boolean) {
  if (viewportWidth <= 0) return NODE_PANEL_FALLBACK_MAX
  const available = viewportWidth - RESERVED_CANVAS_WIDTH - chromeSlotWidth(chromeSlotOpen)
  return Math.max(NODE_PANEL_MIN_WIDTH, available)
}

export function clampNodePanelWidth(width: number, viewportWidth: number, chromeSlotOpen: boolean) {
  const max = nodePanelMaxWidth(viewportWidth, chromeSlotOpen)
  return Math.min(max, Math.max(NODE_PANEL_MIN_WIDTH, width))
}

export function nodePanelLayout(
  width: number,
  viewportWidth: number,
  chromeSlotOpen: boolean,
): NodePanelLayout {
  const max = nodePanelMaxWidth(viewportWidth, chromeSlotOpen)
  return {
    min: NODE_PANEL_MIN_WIDTH,
    max,
    width: Math.min(max, Math.max(NODE_PANEL_MIN_WIDTH, width)),
  }
}

export function isNodeConfigOpen(panelOpen: boolean, type: BlockEnum | null | undefined) {
  return Boolean(panelOpen && type && opensConfigPanel(type))
}

/** 浮层占掉的右侧宽度，用来把迷你地图挪到栏左边。 */
export function dockOverlayWidth(nodeOpen: boolean, chromeSlotOpen: boolean, nodeWidth: number) {
  return (nodeOpen ? nodeWidth : 0) + chromeSlotWidth(chromeSlotOpen)
}

/**
 * Splitter 三栏必须写死像素且加总等于视口，否则空占位栏会在拖过后留下内部 size，
 * 再开 Chrome 槽时 ElSplitter 按总和 > 100% 把节点栏一起缩小。
 */
export function dockPaneSizes(
  viewportWidth: number,
  nodeOpen: boolean,
  chromeSlotOpen: boolean,
  preferredNodeWidth: number,
): DockPaneSizes {
  const usable = Math.max(viewportWidth, 0)
  const layout = nodePanelLayout(preferredNodeWidth, usable, chromeSlotOpen)
  const chrome = chromeSlotWidth(chromeSlotOpen)
  const node = nodeOpen ? layout.width : 0
  const dock = node + chrome
  return {
    spacer: Math.max(0, usable - dock),
    node,
    chrome,
    min: layout.min,
    max: layout.max,
    dock,
    canvas: Math.max(0, usable - layout.max - chrome),
  }
}

/** ElSplitter 的 size / min / max 带 px，避免再被当成百分比。 */
export function panePx(width: number) {
  return `${Math.max(0, width)}px`
}

/**
 * 占位栏 min。0 不能写成 `0px`：ElSplitter 把非空 min 当 truthy，
 * 栏宽被压到 0 后拖条直接 `is-disabled`。
 */
export function paneMinPx(width: number) {
  return width > 0 ? panePx(width) : undefined
}

/**
 * Dock 被窗口压到 0 宽或 0 高。ElSplitter 的 useSize 会除以 0，
 * percentSizes 变成 NaN，放大后内部 size / min / max 不再跟手。
 */
export function isDockCollapsed(width: number, height: number) {
  return width <= 0 || height <= 0
}

/** 浮层 Splitter 第一栏永远是占位，节点栏是第二栏。 */
export function nodeWidthFromSplitterSizes(
  sizes: readonly number[],
  nodeOpen: boolean,
): number | null {
  if (!nodeOpen) return null
  const width = sizes[1]
  return typeof width === 'number' ? width : null
}
