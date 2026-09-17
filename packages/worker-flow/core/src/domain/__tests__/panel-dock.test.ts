import { describe, expect, it } from 'vitest'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import {
  CHROME_SLOT_WIDTH,
  NODE_PANEL_FALLBACK_MAX,
  NODE_PANEL_MIN_WIDTH,
  RESERVED_CANVAS_WIDTH,
  chromeSlotWidth,
  clampNodePanelWidth,
  dockOverlayWidth,
  dockPaneSizes,
  isDockCollapsed,
  isNodeConfigOpen,
  nodePanelLayout,
  nodePanelMaxWidth,
  nodeWidthFromSplitterSizes,
  paneMinPx,
  panePx,
} from '@mg/worker-flow-core/domain/chrome/panel-dock'

describe('domain/panel-dock', () => {
  it('keeps the chrome slot at the node-panel minimum when open', () => {
    expect(CHROME_SLOT_WIDTH).toBe(NODE_PANEL_MIN_WIDTH)
    expect(RESERVED_CANVAS_WIDTH).toBe(NODE_PANEL_MIN_WIDTH)
    expect(chromeSlotWidth(false)).toBe(0)
    expect(chromeSlotWidth(true)).toBe(NODE_PANEL_MIN_WIDTH)
  })

  it('caps a single node panel at viewport minus reserved canvas', () => {
    expect(nodePanelMaxWidth(2000, false)).toBe(2000 - RESERVED_CANVAS_WIDTH)
    expect(nodePanelMaxWidth(0, false)).toBe(NODE_PANEL_FALLBACK_MAX)
    expect(clampNodePanelWidth(400, 2000, false)).toBe(400)
    expect(clampNodePanelWidth(2000, 2000, false)).toBe(1600)
    expect(clampNodePanelWidth(100, 2000, false)).toBe(400)
  })

  it('subtracts the chrome slot from the node max so the canvas stays reserved', () => {
    expect(nodePanelMaxWidth(2000, true)).toBe(2000 - RESERVED_CANVAS_WIDTH - CHROME_SLOT_WIDTH)
    expect(clampNodePanelWidth(1400, 2000, true)).toBe(1200)
    expect(clampNodePanelWidth(400, 2000, true)).toBe(400)
    const next = nodePanelLayout(1400, 2000, true)
    expect(next.width + CHROME_SLOT_WIDTH + RESERVED_CANVAS_WIDTH).toBe(2000)
    expect(next.min).toBe(NODE_PANEL_MIN_WIDTH)
  })

  it('keeps the node panel at 400px when reserved canvas cannot fit both mins', () => {
    expect(nodePanelMaxWidth(1000, true)).toBe(NODE_PANEL_MIN_WIDTH)
    expect(clampNodePanelWidth(400, 1000, true)).toBe(400)
    expect(clampNodePanelWidth(400, 500, true)).toBe(400)
    expect(nodePanelLayout(400, 500, true)).toEqual({
      min: NODE_PANEL_MIN_WIDTH,
      max: NODE_PANEL_MIN_WIDTH,
      width: NODE_PANEL_MIN_WIDTH,
    })
  })

  it('sums overlay width without changing the canvas size', () => {
    expect(dockOverlayWidth(false, false, 400)).toBe(0)
    expect(dockOverlayWidth(true, false, 520)).toBe(520)
    expect(dockOverlayWidth(false, true, 520)).toBe(CHROME_SLOT_WIDTH)
    expect(dockOverlayWidth(true, true, 520)).toBe(520 + CHROME_SLOT_WIDTH)
  })

  it('keeps splitter panes adding up to the viewport when the chrome slot opens', () => {
    const preferred = 1400
    const closed = dockPaneSizes(2000, true, false, preferred)
    expect(closed.node).toBe(1400)
    expect(closed.chrome).toBe(0)
    expect(closed.canvas).toBe(RESERVED_CANVAS_WIDTH)
    expect(closed.spacer + closed.node + closed.chrome).toBe(2000)

    const opened = dockPaneSizes(2000, true, true, preferred)
    expect(opened.node).toBe(1200)
    expect(opened.chrome).toBe(CHROME_SLOT_WIDTH)
    expect(opened.dock).toBe(1600)
    expect(opened.canvas).toBe(RESERVED_CANVAS_WIDTH)
    expect(opened.spacer + opened.node + opened.chrome).toBe(2000)
    expect(preferred).toBe(1400)
  })

  it('yields reserved canvas before shrinking the node panel below 400px', () => {
    const tight = dockPaneSizes(1000, true, true, 400)
    expect(tight.node).toBe(NODE_PANEL_MIN_WIDTH)
    expect(tight.chrome).toBe(CHROME_SLOT_WIDTH)
    expect(tight.canvas).toBe(200)
    expect(tight.spacer + tight.node + tight.chrome).toBe(1000)
  })

  it('formats splitter sizes as pixel strings', () => {
    expect(panePx(400)).toBe('400px')
    expect(panePx(0)).toBe('0px')
    expect(panePx(-12)).toBe('0px')
    expect(paneMinPx(400)).toBe('400px')
    expect(paneMinPx(0)).toBeUndefined()
    expect(paneMinPx(-12)).toBeUndefined()
  })

  it('treats a 0-wide or 0-tall dock as collapsed', () => {
    expect(isDockCollapsed(1280, 720)).toBe(false)
    expect(isDockCollapsed(0, 720)).toBe(true)
    expect(isDockCollapsed(1280, 0)).toBe(true)
    expect(isDockCollapsed(0, 0)).toBe(true)
  })

  it('reads the node width from the second splitter pane', () => {
    expect(nodeWidthFromSplitterSizes([1200, 400], true)).toBe(400)
    expect(nodeWidthFromSplitterSizes([800, 400, 400], true)).toBe(400)
    expect(nodeWidthFromSplitterSizes([1600, 400], false)).toBeNull()
    expect(nodeWidthFromSplitterSizes([1600], true)).toBeNull()
  })

  it('opens the node config overlay only for types that have a panel', () => {
    expect(isNodeConfigOpen(true, BlockEnum.LLM)).toBe(true)
    expect(isNodeConfigOpen(true, BlockEnum.Note)).toBe(false)
    expect(isNodeConfigOpen(false, BlockEnum.LLM)).toBe(false)
    expect(isNodeConfigOpen(true, null)).toBe(false)
  })
})
