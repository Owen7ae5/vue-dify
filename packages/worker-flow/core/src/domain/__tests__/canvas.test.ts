import { describe, expect, it } from 'vitest'
import {
  CONTAINER_CHILD_EXTENT,
  CONTAINER_MIN_HEIGHT,
  CONTAINER_MIN_WIDTH,
  NODE_HEIGHT,
  NODE_WIDTH,
  NOTE_HEIGHT,
  NOTE_MIN_HEIGHT,
  NOTE_MIN_WIDTH,
  NOTE_STRIPE_HEIGHT,
  NOTE_WIDTH,
  NOTE_Z_INDEX,
} from '@mg/worker-flow-core/constants/workflow'
import {
  addFreeNode,
  addNodeAfter,
  changeNodeType,
  createStartGraph,
  pasteNode,
} from '@mg/worker-flow-core/domain/graph'
import {
  restoreParentLock,
  shouldRenderOnlyVisibleElements,
  snapshotParentLock,
} from '@mg/worker-flow-core/domain/canvas'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('domain/canvas', () => {
  it('does not drop a second start onto the pane', () => {
    const result = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.Start,
      position: { x: 10, y: 10 },
      nodeId: 'start-2',
    })
    expect(result.nodeId).toBeNull()
  })

  it('drops a trigger from the palette onto the pane', () => {
    const result = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.TriggerWebhook,
      position: { x: 320, y: 180 },
      nodeId: 'hook-1',
    })
    expect(result.nodeId).toBe('hook-1')
    expect(result.graph.nodes.some((item) => item.data.type === BlockEnum.TriggerWebhook)).toBe(
      true,
    )
  })

  it('adds a free node at the given position without an edge', () => {
    const result = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      position: { x: 320, y: 180 },
      nodeId: 'llm-1',
    })
    expect(result.nodeId).toBe('llm-1')
    expect(result.graph.edges).toHaveLength(0)
    expect(result.graph.nodes.at(-1)?.position).toEqual({ x: 320, y: 180 })
  })

  it('adds a note outside the regular palette', () => {
    const result = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.Note,
      position: { x: 40, y: 40 },
      nodeId: 'note-1',
    })
    const note = result.graph.nodes.at(-1)
    expect(note?.data.type).toBe(BlockEnum.Note)
    expect(note?.zIndex).toBe(NOTE_Z_INDEX)
    expect(NOTE_WIDTH).toBeGreaterThan(NODE_WIDTH)
    expect(NOTE_HEIGHT).toBe(NODE_HEIGHT + NOTE_STRIPE_HEIGHT)
    expect(NOTE_MIN_WIDTH).toBe(NOTE_WIDTH)
    expect(NOTE_MIN_HEIGHT).toBe(NOTE_HEIGHT)
    expect(CONTAINER_MIN_WIDTH).toBe(NODE_WIDTH)
    expect(CONTAINER_MIN_HEIGHT).toBe(135)
    expect(note?.width).toBe(NOTE_WIDTH)
    expect(note?.height).toBe(NOTE_HEIGHT)
  })

  it('changes a node type and remaps outgoing handles', () => {
    const withLlm = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const next = changeNodeType(withLlm, 'llm-1', BlockEnum.IfElse)
    const node = next.nodes.find((item) => item.id === 'llm-1')
    expect(node?.data.type).toBe(BlockEnum.IfElse)
    expect(next.edges[0]?.data.targetType).toBe(BlockEnum.IfElse)
  })

  it('pastes onto an explicit canvas position', () => {
    const source = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph.nodes[1]!
    const result = pasteNode(createStartGraph('start-1'), source, 'llm-copy', {
      x: 12,
      y: 24,
    })
    expect(result.graph.nodes.at(-1)?.position).toEqual({ x: 12, y: 24 })
  })

  it('snapshots and restores a parent box without rewriting identity', () => {
    const parent = {
      id: 'loop-1',
      position: { x: 10, y: 20 },
      width: 400,
      height: 300,
      style: { width: '400px' },
    }
    const lock = snapshotParentLock(parent)
    expect(lock).toEqual({
      id: 'loop-1',
      x: 10,
      y: 20,
      width: 400,
      height: 300,
      style: { width: '400px' },
    })
    parent.position = { x: 99, y: 99 }
    parent.width = 1
    restoreParentLock(parent, lock!)
    expect(parent.position).toEqual({ x: 10, y: 20 })
    expect(parent.width).toBe(400)
    expect(parent.style).toEqual({ width: '400px' })
    expect(snapshotParentLock(null)).toBeNull()
  })

  it('keeps viewport culling on during nested-scope drag; only capture or relayout turn it off', () => {
    expect(
      shouldRenderOnlyVisibleElements({
        capturingCanvas: false,
      }),
    ).toBe(true)
    expect(
      shouldRenderOnlyVisibleElements({
        capturingCanvas: true,
      }),
    ).toBe(false)
    expect(
      shouldRenderOnlyVisibleElements({
        capturingCanvas: false,
        relayoutingCanvas: true,
      }),
    ).toBe(false)
  })

  it('shows why a stale child computedPosition collapses after the parent moves', () => {
    const relative = { x: 80, y: 48 }
    const child = { width: 240, height: 90 }
    const parent = { width: 520, height: 228 }
    const origin = { x: 100, y: 80 }
    const moved = { x: 1800, y: 80 }
    const preserved = remountChildRelative({
      childComputed: {
        x: moved.x + relative.x,
        y: moved.y + relative.y,
      },
      parentComputed: moved,
      child,
      parent,
    })
    const collapsed = remountChildRelative({
      childComputed: {
        x: origin.x + relative.x,
        y: origin.y + relative.y,
      },
      parentComputed: moved,
      child,
      parent,
    })
    expect(preserved).toEqual(relative)
    expect(collapsed).not.toEqual(relative)
    expect(collapsed.x).toBe(CONTAINER_CHILD_EXTENT.padding[3])
  })
})

function remountChildRelative(input: {
  childComputed: { x: number; y: number }
  parentComputed: { x: number; y: number }
  child: { width: number; height: number }
  parent: { width: number; height: number }
}) {
  const [top, right, bottom, left] = CONTAINER_CHILD_EXTENT.padding
  const minX = input.parentComputed.x + left
  const minY = input.parentComputed.y + top
  const maxX = input.parentComputed.x + input.parent.width - right - input.child.width
  const maxY = input.parentComputed.y + input.parent.height - bottom - input.child.height
  const x = Math.min(Math.max(input.childComputed.x, minX), maxX)
  const y = Math.min(Math.max(input.childComputed.y, minY), maxY)
  return {
    x: x - input.parentComputed.x,
    y: y - input.parentComputed.y,
  }
}
