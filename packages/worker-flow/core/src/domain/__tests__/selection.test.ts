import { describe, expect, it } from 'vitest'
import { createStartGraph, addNodeAfter } from '@mg/worker-flow-core/domain/graph'
import {
  AlignKind,
  DistributeKind,
  alignNodes,
  copyNodes,
  distributeNodes,
  parseClipboard,
  pasteNodes,
  stringifyClipboard,
} from '@mg/worker-flow-core/domain/graph/index'
import {
  BoxSelectEnd,
  ContextMenuKind,
  ClickAfterRemove,
  clickAfterRemove,
  clickAfterRestore,
  filterBoxSelectIds,
  isActiveMultiSelection,
  isBoxSelectGesture,
  resolveBoxSelectEnd,
  resolveContextMenu,
  shouldClearClickOnPanelClose,
  shouldClearClickOnPaneClick,
  resolveCopyTargets,
  resolveRemoveTargets,
  selectionBounds,
  selectionAutoPan,
  selectionRectFromPoints,
} from '@mg/worker-flow-core/domain/chrome/selection'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowNode } from '@mg/worker-flow-core/types/workflow'

function llm(id: string, x: number, y: number, selected = true): WorkflowNode {
  return {
    id,
    type: 'custom',
    position: { x, y },
    selected,
    width: 240,
    height: 90,
    data: {
      type: BlockEnum.LLM,
      title: id,
      desc: '',
    },
  }
}

describe('domain/selection', () => {
  it('aligns selected nodes to the left and top of the group', () => {
    const graph = {
      nodes: [llm('a', 100, 40), llm('b', 300, 180)],
      edges: [],
    }
    const left = alignNodes(graph, ['a', 'b'], AlignKind.left)
    expect(left.nodes.map((node) => node.position.x)).toEqual([100, 100])
    const top = alignNodes(graph, ['a', 'b'], AlignKind.top)
    expect(top.nodes.map((node) => node.position.y)).toEqual([40, 40])
  })

  it('distributes three nodes with equal horizontal gaps', () => {
    const graph = {
      nodes: [llm('a', 0, 0), llm('b', 80, 0), llm('c', 400, 0)],
      edges: [],
    }
    const next = distributeNodes(graph, ['a', 'b', 'c'], DistributeKind.horizontal)
    const xs = next.nodes.map((node) => node.position.x)
    expect(xs[0]).toBe(0)
    expect(xs[1]).toBe(300)
    expect(xs[2]).toBe(600)
  })

  it('pushes overlapping nodes apart after align', () => {
    const graph = {
      nodes: [llm('a', 100, 40), llm('b', 400, 60)],
      edges: [],
    }
    const left = alignNodes(graph, ['a', 'b'], AlignKind.left)
    expect(left.nodes[0]?.position).toEqual({ x: 100, y: 40 })
    expect(left.nodes[1]?.position).toEqual({ x: 100, y: 169 })
    const top = alignNodes(graph, ['a', 'b'], AlignKind.top)
    expect(top.nodes[0]?.position).toEqual({ x: 100, y: 40 })
    expect(top.nodes[1]?.position).toEqual({ x: 400, y: 40 })
  })

  it('pastes a connected selection with remapped ids', () => {
    const source = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withCode = addNodeAfter(source, {
      type: BlockEnum.Code,
      sourceId: 'llm-1',
      nodeId: 'code-1',
    }).graph
    const clip = {
      nodes: withCode.nodes
        .filter((node) => node.id !== 'start-1')
        .map((node) => ({ ...node, selected: true })),
      edges: withCode.edges.filter((edge) => edge.source === 'llm-1'),
    }
    let seq = 0
    const result = pasteNodes(createStartGraph('start-1'), clip, () => `copy-${++seq}`)
    expect(result.nodeIds).toEqual(['copy-1', 'copy-2'])
    expect(result.selectId).toBeNull()
    expect(result.graph.nodes.filter((node) => node.selected)).toEqual([])
    expect(result.graph.nodes).toHaveLength(3)
    expect(
      result.graph.edges.some((edge) => edge.source === 'copy-1' && edge.target === 'copy-2'),
    ).toBe(true)
    const original = withCode.nodes.find((node) => node.id === 'llm-1')
    const pasted = result.graph.nodes.find((node) => node.id === 'copy-1')
    expect(pasted?.position.x).not.toBe(original?.position.x)
    expect(
      (pasted?.position.x ?? 0) < (original?.position.x ?? 0) + 240 &&
        (original?.position.x ?? 0) < (pasted?.position.x ?? 0) + 240 &&
        (pasted?.position.y ?? 0) < (original?.position.y ?? 0) + 90 &&
        (original?.position.y ?? 0) < (pasted?.position.y ?? 0) + 90,
    ).toBe(false)
  })

  it('places a pasted group at the given origin', () => {
    const clip = { nodes: [llm('llm-1', 80, 40)], edges: [] }
    const result = pasteNodes(createStartGraph('start-1'), clip, () => 'copy-1', { x: 320, y: 180 })
    expect(result.selectId).toBe('copy-1')
    expect(result.graph.nodes.find((node) => node.id === 'copy-1')?.selected).toBe(true)
    expect(result.graph.nodes.find((node) => node.id === 'copy-1')?.position).toEqual({
      x: 320,
      y: 180,
    })
  })

  it('copies nodes as detached data and keeps only inner edges', () => {
    const source = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const graph = addNodeAfter(source, {
      type: BlockEnum.Code,
      sourceId: 'llm-1',
      nodeId: 'code-1',
    }).graph
    const clip = copyNodes(graph, ['start-1', 'llm-1', 'code-1'])
    expect(clip?.nodes.map((node) => node.id)).toEqual(['llm-1', 'code-1'])
    expect(clip?.edges).toHaveLength(1)
    expect(clip?.edges[0]?.source).toBe('llm-1')
    expect(clip?.nodes[0]?.selected).toBe(false)
    clip!.nodes[0]!.data.title = '改过'
    expect(graph.nodes.find((node) => node.id === 'llm-1')?.data.title).not.toBe('改过')
    expect(copyNodes(graph, ['start-1'])).toBeNull()
  })

  it('copies a container together with nested children and inner edges', () => {
    const iteration = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const graph = addNodeAfter(iteration, {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph
    const clip = copyNodes(graph, ['iter-1'])
    expect(clip?.nodes.map((node) => node.id).sort()).toEqual(
      ['iter-1', 'iter-start-1', 'llm-in'].sort(),
    )
    expect(
      clip?.edges.some((edge) => edge.source === 'iter-start-1' && edge.target === 'llm-in'),
    ).toBe(true)
    let seq = 0
    const pasted = pasteNodes(createStartGraph('start-1'), clip!, () => `copy-${++seq}`, {
      x: 400,
      y: 80,
    })
    expect(pasted.nodeIds[0]).toBe('copy-1')
    expect(pasted.selectId).toBe('copy-1')
    const parent = pasted.graph.nodes.find((node) => node.id === 'copy-1')
    const start = pasted.graph.nodes.find(
      (node) => node.parentNode === 'copy-1' && node.data.type === BlockEnum.IterationStart,
    )
    expect(parent?.selected).toBe(true)
    expect(
      pasted.graph.nodes
        .filter((node) => node.parentNode === 'copy-1')
        .every((node) => !node.selected),
    ).toBe(true)
    expect(parent?.position).toEqual({ x: 400, y: 80 })
    expect(start?.position).toEqual(
      graph.nodes.find((node) => node.id === 'iter-start-1')?.position,
    )
  })

  it('encodes copied node data as clipboard text', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const clip = copyNodes(graph, ['llm-1'])
    expect(clip).toBeTruthy()
    const text = stringifyClipboard(clip!)
    const parsed = JSON.parse(text) as {
      kind: string
      nodes: Array<{ id: string; data: { type: string } }>
    }
    expect(parsed.kind).toBe('dify-workflow-clipboard')
    expect(parsed.nodes[0]?.id).toBe('llm-1')
    expect(parsed.nodes[0]?.data.type).toBe(BlockEnum.LLM)
    expect(parseClipboard(text)?.nodes[0]?.data.title).toBe(clip?.nodes[0]?.data.title)
    expect(parseClipboard('not-json')).toBeNull()
  })

  it('pans the viewport when the pointer sits on a selection edge', () => {
    const bounds = { width: 800, height: 600 }
    expect(selectionAutoPan({ x: 400, y: 300 }, bounds)).toEqual({ x: 0, y: 0 })
    expect(selectionAutoPan({ x: 0, y: 300 }, bounds).x).toBeGreaterThan(0)
    expect(selectionAutoPan({ x: 800, y: 300 }, bounds).x).toBeLessThan(0)
    expect(selectionAutoPan({ x: 400, y: 0 }, bounds).y).toBeGreaterThan(0)
    expect(selectionAutoPan({ x: 400, y: 600 }, bounds).y).toBeLessThan(0)
  })

  it('keeps the selection origin when the box is dragged backwards', () => {
    expect(selectionRectFromPoints({ x: 120, y: 80 }, { x: 40, y: 20 })).toEqual({
      startX: 120,
      startY: 80,
      x: 40,
      y: 20,
      width: 80,
      height: 60,
    })
  })

  it('treats sub-threshold pointer travel as a canvas click, not a box select', () => {
    expect(isBoxSelectGesture(null)).toBe(false)
    expect(isBoxSelectGesture({ width: 0, height: 0 })).toBe(false)
    expect(isBoxSelectGesture({ width: 3, height: 7 })).toBe(false)
    expect(isBoxSelectGesture({ width: 8, height: 1 })).toBe(true)
    expect(isBoxSelectGesture({ width: 1, height: 20 })).toBe(true)
    expect(resolveBoxSelectEnd({ width: 2, height: 2 }, 1)).toBe(BoxSelectEnd.paneClick)
    expect(resolveBoxSelectEnd({ width: 24, height: 16 }, 2)).toBe(BoxSelectEnd.multiSelect)
    expect(resolveBoxSelectEnd({ width: 24, height: 16 }, 0)).toBe(BoxSelectEnd.empty)
  })

  it('clears Click on pane click only when there is no candidate or pane-click guard', () => {
    expect(shouldClearClickOnPaneClick({ hasCandidate: true, suppressPaneClick: false })).toBe(
      false,
    )
    expect(shouldClearClickOnPaneClick({ hasCandidate: false, suppressPaneClick: true })).toBe(
      false,
    )
    expect(shouldClearClickOnPaneClick({ hasCandidate: false, suppressPaneClick: false })).toBe(
      true,
    )
  })

  it('clears Click on panel close only when the panel is still open', () => {
    expect(shouldClearClickOnPanelClose(true)).toBe(true)
    expect(shouldClearClickOnPanelClose(false)).toBe(false)
  })

  it('opens the selection menu only inside the box, and the pane menu on the canvas', () => {
    expect(isActiveMultiSelection(true, 2)).toBe(true)
    expect(isActiveMultiSelection(true, 1)).toBe(true)
    expect(isActiveMultiSelection(true, 0)).toBe(false)
    expect(isActiveMultiSelection(false, 2)).toBe(false)

    const box = { x: 100, y: 40, width: 440, height: 230 }
    expect(resolveContextMenu({ at: 'selection', selectionActive: true })).toBe(
      ContextMenuKind.selection,
    )
    expect(
      resolveContextMenu({
        at: 'node',
        selectionActive: true,
        nodeSelected: true,
      }),
    ).toBe(ContextMenuKind.selection)
    expect(
      resolveContextMenu({
        at: 'pane',
        selectionActive: true,
        point: { x: 120, y: 80 },
        box,
      }),
    ).toBe(ContextMenuKind.selection)
    expect(
      resolveContextMenu({
        at: 'pane',
        selectionActive: true,
        point: { x: 10, y: 10 },
        box,
      }),
    ).toBe(ContextMenuKind.pane)
    expect(
      resolveContextMenu({
        at: 'node',
        selectionActive: true,
        nodeSelected: false,
      }),
    ).toBe(ContextMenuKind.node)
    expect(
      resolveContextMenu({
        at: 'edge',
        selectionActive: true,
      }),
    ).toBe(ContextMenuKind.edge)
  })

  it('builds a selection box from selected node extents', () => {
    const bounds = selectionBounds([llm('a', 100, 40), llm('b', 300, 180)])
    expect(bounds).toEqual({ x: 100, y: 40, width: 440, height: 230 })
    expect(selectionBounds([llm('a', 100, 40, false)])).toBeNull()
  })

  it('resolves copy targets as boxed, then menu, Click, then panel', () => {
    const split = {
      boxedIds: [] as string[],
      menuNodeId: null as string | null,
      clickedNodeId: 'click',
      selectedNodeId: 'panel',
    }
    expect(resolveCopyTargets({ ...split, boxedIds: ['a', 'b'] })).toEqual(['a', 'b'])
    expect(resolveCopyTargets({ ...split, menuNodeId: 'menu' })).toEqual(['menu'])
    expect(resolveCopyTargets(split)).toEqual(['click'])
    expect(resolveCopyTargets({ ...split, clickedNodeId: null })).toEqual(['panel'])
    expect(
      resolveCopyTargets({
        boxedIds: [],
        menuNodeId: null,
        clickedNodeId: null,
        selectedNodeId: null,
      }),
    ).toEqual([])
  })

  it('resolves remove targets as boxed, then menu, Click, then panel', () => {
    expect(
      resolveRemoveTargets({
        boxedIds: ['a'],
        menuNodeId: 'menu',
        clickedNodeId: 'click',
        selectedNodeId: 'panel',
        selectedEdgeIds: [],
      }),
    ).toEqual({ nodeIds: ['a'], edgeIds: [] })
    expect(
      resolveRemoveTargets({
        boxedIds: [],
        menuNodeId: null,
        clickedNodeId: 'click',
        selectedNodeId: 'panel',
        selectedEdgeIds: [],
      }),
    ).toEqual({ nodeIds: ['click'], edgeIds: [] })
  })

  it('deletes only selected edges, even if a node is still Clicked', () => {
    expect(
      resolveRemoveTargets({
        boxedIds: ['a'],
        menuNodeId: 'menu',
        clickedNodeId: 'click',
        selectedNodeId: 'panel',
        selectedEdgeIds: ['e1'],
      }),
    ).toEqual({ nodeIds: [], edgeIds: ['e1'] })
  })

  it('preserves Click after remove only when that node was not deleted', () => {
    expect(clickAfterRemove('click', ['panel'])).toBe(ClickAfterRemove.preserve)
    expect(clickAfterRemove('click', ['click'])).toBe(ClickAfterRemove.clear)
    expect(clickAfterRemove(null, ['panel'])).toBe(ClickAfterRemove.clear)
  })

  it('keeps Click after restore when the node is still in the Graph', () => {
    expect(
      clickAfterRestore({
        clickedNodeId: 'click',
        liveNodeIds: ['start', 'click'],
        fallbackId: 'panel',
      }),
    ).toBe('click')
    expect(
      clickAfterRestore({
        clickedNodeId: 'gone',
        liveNodeIds: ['start', 'panel'],
        fallbackId: 'panel',
      }),
    ).toBe('panel')
    expect(
      clickAfterRestore({
        clickedNodeId: null,
        liveNodeIds: ['start'],
        fallbackId: 'panel',
      }),
    ).toBeNull()
  })

  it('drops iteration children from a box even when the rect hits them', () => {
    const graph = addNodeAfter(
      addNodeAfter(createStartGraph('start-1'), {
        type: BlockEnum.Iteration,
        sourceId: 'start-1',
        nodeId: 'iter-1',
        startId: 'iter-start-1',
      }).graph,
      { type: BlockEnum.LLM, sourceId: 'iter-start-1', nodeId: 'llm-in' },
    ).graph
    expect(
      filterBoxSelectIds(graph.nodes, ['start-1', 'iter-1', 'iter-start-1', 'llm-in']),
    ).toEqual(['start-1', 'iter-1'])
  })

  it('drops loop children from a box even when the rect hits them', () => {
    const graph = addNodeAfter(
      addNodeAfter(createStartGraph('start-1'), {
        type: BlockEnum.Loop,
        sourceId: 'start-1',
        nodeId: 'loop-1',
        startId: 'loop-start-1',
        endId: 'loop-end-1',
      }).graph,
      { type: BlockEnum.LLM, sourceId: 'loop-start-1', nodeId: 'llm-in' },
    ).graph
    expect(
      filterBoxSelectIds(graph.nodes, [
        'start-1',
        'loop-1',
        'loop-start-1',
        'loop-end-1',
        'llm-in',
      ]),
    ).toEqual(['start-1', 'loop-1'])
  })
})
