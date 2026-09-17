import { describe, expect, it } from 'vitest'
import {
  SelectorPlacement,
  activeSelectorNodeId,
  candidateOverlayStyle,
  isEdgeActive,
  isEdgeHoverSurface,
  locksCanvasScroll,
  selectorAnchorFromRect,
  shouldPinNodeAdd,
  shouldPinNodeMore,
  shouldShowEdgeAdd,
} from '@mg/worker-flow-core/domain/chrome/index'
import type { ChromeState } from '@mg/worker-flow-core/domain/chrome/index'
import { POPOVER_PLACEMENTS } from '@mg/worker-flow-core/domain/chrome/popover'

const idle: ChromeState = {
  clickedNodeId: null,
  hoveredNodeId: null,
  draggingNodeId: null,
  hoveredEdgeId: null,
  insertEdgeId: null,
  selectorNodeId: null,
  menuNodeId: null,
  menuEdgeId: null,
  boxSelecting: false,
}

describe('domain/chrome', () => {
  it('pins the more button for the clicked or menu node only', () => {
    expect(shouldPinNodeMore({ ...idle, clickedNodeId: 'a' }, 'a')).toBe(true)
    expect(shouldPinNodeMore({ ...idle, clickedNodeId: 'a' }, 'b')).toBe(false)
    expect(shouldPinNodeMore({ ...idle, menuNodeId: 'b' }, 'b')).toBe(true)
  })

  it('locks canvas scroll for context menus and an open block selector', () => {
    const closed = {
      nodeMenu: null,
      edgeMenu: null,
      selectionMenu: null,
      paneMenu: null,
      selectorOpen: false,
    }
    expect(locksCanvasScroll(closed)).toBe(false)
    expect(locksCanvasScroll({ ...closed, nodeMenu: { x: 1, y: 2 } })).toBe(true)
    expect(locksCanvasScroll({ ...closed, paneMenu: { x: 1, y: 2 } })).toBe(true)
    // 画布右键 → 添加节点：paneMenu 已关，只剩 selector
    expect(locksCanvasScroll({ ...closed, selectorOpen: true })).toBe(true)
  })

  it("pins the node add button while that node's selector is open", () => {
    expect(shouldPinNodeAdd({ ...idle, selectorNodeId: 'a' }, 'a')).toBe(true)
    expect(shouldPinNodeAdd({ ...idle, selectorNodeId: 'a' }, 'b')).toBe(false)
    expect(shouldPinNodeAdd({ ...idle, clickedNodeId: 'a' }, 'a')).toBe(true)
    expect(shouldPinNodeAdd(idle, 'a')).toBe(false)
  })

  it('pins the source node for after-node and the target node for before-node', () => {
    expect(activeSelectorNodeId({ open: true, mode: 'after', sourceId: 'a', targetId: 'b' })).toBe(
      'a',
    )
    expect(activeSelectorNodeId({ open: true, mode: 'before', sourceId: 'a', targetId: 'b' })).toBe(
      'b',
    )
    expect(
      activeSelectorNodeId({ open: true, mode: 'on-edge', sourceId: 'a', targetId: 'b' }),
    ).toBe(null)
    expect(activeSelectorNodeId({ open: false, mode: 'after', sourceId: 'a', targetId: 'b' })).toBe(
      null,
    )
  })

  it('keeps edge highlight from hover, selection, or an open node menu', () => {
    const edge = { id: 'e1', source: 'a', target: 'b' }
    expect(isEdgeActive({ ...idle, hoveredNodeId: 'a' }, edge)).toBe(true)
    expect(isEdgeActive({ ...idle, menuNodeId: 'b' }, edge)).toBe(true)
    expect(isEdgeActive(idle, { ...edge, selected: true })).toBe(true)
    expect(isEdgeActive(idle, edge)).toBe(false)
  })

  it('keeps connected edges lit while a single node is dragging, even without hover', () => {
    const edge = { id: 'e1', source: 'a', target: 'b' }
    expect(isEdgeActive({ ...idle, draggingNodeId: 'a' }, edge)).toBe(true)
    expect(isEdgeActive({ ...idle, draggingNodeId: 'b' }, edge)).toBe(true)
    expect(isEdgeActive({ ...idle, draggingNodeId: 'c' }, edge)).toBe(false)
  })

  it('shows the mid-edge add button only on hover, never while box selecting', () => {
    expect(shouldShowEdgeAdd({ ...idle, hoveredEdgeId: 'e1' }, 'e1')).toBe(true)
    expect(shouldShowEdgeAdd({ ...idle, hoveredEdgeId: 'e1', boxSelecting: true }, 'e1')).toBe(
      false,
    )
    expect(shouldShowEdgeAdd({ ...idle, boxSelecting: false }, 'e1', true)).toBe(true)
    expect(shouldShowEdgeAdd(idle, 'e1')).toBe(false)
  })

  it('does not treat a leftover node-lit edge as an add hover', () => {
    expect(shouldShowEdgeAdd({ ...idle, hoveredNodeId: 'a' }, 'e1')).toBe(false)
  })

  it('treats only the edge path and mid-edge hit as an edge hover surface', () => {
    expect(isEdgeHoverSurface(null)).toBe(false)
    expect(isEdgeHoverSurface({ closest: () => null })).toBe(false)
    expect(isEdgeHoverSurface({ closest: () => ({}) })).toBe(true)
  })

  it('keeps the mid-edge add button while the insert selector is open on that edge', () => {
    expect(shouldShowEdgeAdd({ ...idle, insertEdgeId: 'e1' }, 'e1')).toBe(true)
    expect(shouldShowEdgeAdd({ ...idle, insertEdgeId: 'e1' }, 'e2')).toBe(false)
    expect(
      isEdgeActive({ ...idle, insertEdgeId: 'e1' }, { id: 'e1', source: 'a', target: 'b' }),
    ).toBe(true)
  })

  it('keeps the edge lit while its context menu is open and hides that edge add button', () => {
    const edge = { id: 'e1', source: 'a', target: 'b' }
    expect(isEdgeActive({ ...idle, menuEdgeId: 'e1' }, edge)).toBe(true)
    expect(shouldShowEdgeAdd({ ...idle, hoveredEdgeId: 'e1', menuEdgeId: 'e1' }, 'e1')).toBe(false)
    expect(shouldShowEdgeAdd({ ...idle, hoveredEdgeId: 'e2', menuEdgeId: 'e1' }, 'e2')).toBe(true)
  })

  it('uses selector sides that ElTooltip placement accepts', () => {
    expect(POPOVER_PLACEMENTS).toContain(SelectorPlacement.right)
    expect(POPOVER_PLACEMENTS).toContain(SelectorPlacement.left)
  })

  it('builds a selector anchor from a rect and defaults to the right', () => {
    expect(selectorAnchorFromRect({ x: 200, y: 300, width: 16, height: 16 })).toEqual({
      x: 200,
      y: 300,
      width: 16,
      height: 16,
      placement: SelectorPlacement.right,
    })
  })

  it('keeps the given offset and incoming-side placement', () => {
    expect(
      selectorAnchorFromRect(
        { x: 10, y: 20, width: 8, height: 8 },
        { offset: 5, placement: SelectorPlacement.left },
      ),
    ).toEqual({
      x: 10,
      y: 20,
      width: 8,
      height: 8,
      offset: 5,
      placement: SelectorPlacement.left,
    })
  })

  it('pins the candidate top-left to the pointer and scales from that origin', () => {
    expect(candidateOverlayStyle({ x: 40, y: 80 }, 2)).toEqual({
      left: '40px',
      top: '80px',
      transform: 'scale(2)',
      transformOrigin: '0 0',
    })
  })
})
