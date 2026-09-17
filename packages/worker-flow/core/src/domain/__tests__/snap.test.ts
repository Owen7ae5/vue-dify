import { describe, expect, it } from 'vitest'
import { snapDrag } from '@mg/worker-flow-core/domain/canvas/snap'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowNode } from '@mg/worker-flow-core/types/workflow'

function node(id: string, x: number, y: number, extra: Partial<WorkflowNode> = {}): WorkflowNode {
  return {
    id,
    type: 'custom',
    position: { x, y },
    width: 240,
    height: 90,
    data: { type: BlockEnum.LLM, title: id, desc: '' },
    ...extra,
  }
}

describe('domain/snap', () => {
  it('snaps a dragged node to another top edge', () => {
    const nodes = [node('a', 80, 100), node('b', 400, 106)]
    const result = snapDrag(nodes, [nodes[1]!], 8)
    expect(result.dy).toBe(-6)
    expect(result.dx).toBe(0)
    expect(result.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ axis: 'y', value: 100, start: 80, end: 640 }),
      ]),
    )
  })

  it('snaps left edges of stacked nodes', () => {
    const nodes = [node('a', 80, 40), node('b', 86, 200)]
    const result = snapDrag(nodes, [nodes[1]!], 8)
    expect(result.dx).toBe(-6)
    expect(result.lines).toEqual(
      expect.arrayContaining([expect.objectContaining({ axis: 'x', value: 80 })]),
    )
  })

  it('does not snap to a shared right edge', () => {
    const end = node('end', 400, 40, {
      width: 244,
      data: { type: BlockEnum.End, title: '结束', desc: '' },
    })
    const iter = node('iter', 120, 200, {
      width: 520,
      height: 228,
      data: { type: BlockEnum.Iteration, title: '迭代', desc: '' },
    })
    expect(snapDrag([end, iter], [end], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('does not snap when the gap is beyond the threshold', () => {
    const nodes = [node('a', 80, 40), node('b', 400, 60)]
    expect(snapDrag(nodes, [nodes[1]!], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('does not snap or draw guides when multiple nodes are dragged', () => {
    const nodes = [node('guide', 80, 40), node('a', 400, 46), node('b', 400, 160)]
    expect(snapDrag(nodes, [nodes[1]!, nodes[2]!], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('snaps from the proposed mouse position, not a previously snapped one', () => {
    const guide = node('a', 80, 100)
    const raw = node('b', 400, 106)
    const alreadySnapped = node('b', 400, 100)
    expect(snapDrag([guide, raw], [raw], 8).dy).toBe(-6)
    expect(snapDrag([guide, alreadySnapped], [raw], 8).dy).toBe(-6)
    expect(snapDrag([guide, alreadySnapped], [alreadySnapped], 8).dy).toBe(0)
  })

  it('picks the nearest node along the current edge, not a farther closer-delta', () => {
    const near = node('near', 400, 106)
    const far = node('far', 1200, 101)
    const dragged = node('drag', 80, 100)
    const result = snapDrag([near, far, dragged], [dragged], 8)
    expect(result.dy).toBe(6)
    expect(result.lines).toEqual(
      expect.arrayContaining([expect.objectContaining({ axis: 'y', value: 106 })]),
    )
  })

  it('does not snap to a diagonal node outside the outward extension', () => {
    const nodes = [node('a', 80, 40), node('b', 400, 300)]
    expect(snapDrag(nodes, [nodes[1]!], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('does not draw a vertical line through a node by matching left to center', () => {
    const guide = node('guide', 80, 40)
    const dragged = node('drag', 194, 200)
    const result = snapDrag([guide, dragged], [dragged], 8)
    expect(result.dx).toBe(0)
    expect(result.lines).toEqual([])
  })

  it('does not show a left-edge guide when the dragged node is clearly to the right', () => {
    const column = node('col', 80, 40)
    const dragged = node('drag', 160, 400)
    expect(snapDrag([column, dragged], [dragged], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('uses absolute coordinates for nested nodes', () => {
    const parent = node('loop', 100, 80, {
      width: 520,
      height: 228,
      data: { type: BlockEnum.Loop, title: '循环', desc: '' },
    })
    const child = node('inner', 20, 70, { parentNode: 'loop' })
    const sibling = node('peer', 260, 64, { parentNode: 'loop' })
    const nodes = [parent, child, sibling]
    const result = snapDrag(nodes, [child], 8)
    expect(result.dy).toBe(-6)
    expect(result.lines.some((line) => line.axis === 'y' && line.value === 144)).toBe(true)
  })

  it('only snaps a container child to siblings inside the same container', () => {
    const parent = node('loop', 100, 80, {
      width: 520,
      height: 228,
      data: { type: BlockEnum.Loop, title: '循环', desc: '' },
    })
    const child = node('inner', 20, 70, { parentNode: 'loop' })
    const outside = node('out', 120, 144)
    expect(snapDrag([parent, child, outside], [child], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('does not snap a canvas node to a child inside a container', () => {
    const parent = node('loop', 800, 200, {
      width: 520,
      height: 228,
      data: { type: BlockEnum.Loop, title: '循环', desc: '' },
    })
    const child = node('inner', 20, 206, { parentNode: 'loop' })
    const canvas = node('out', 80, 400)
    expect(snapDrag([parent, child, canvas], [canvas], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('prefers computedPosition over nested local coordinates', () => {
    const parent = node('loop', 0, 0, {
      width: 520,
      height: 228,
      data: { type: BlockEnum.Loop, title: '循环', desc: '' },
    })
    const child = {
      ...node('inner', 9999, 9999, { parentNode: 'loop' }),
      computedPosition: { x: 120, y: 150 },
    }
    const sibling = {
      ...node('peer', 0, 0, { parentNode: 'loop' }),
      computedPosition: { x: 360, y: 144 },
    }
    const result = snapDrag([parent, child, sibling], [child], 8)
    expect(result.dy).toBe(-6)
  })

  it('does not snap to center or right edges', () => {
    const wide = node('wide', 80, 40, {
      width: 520,
      height: 228,
      data: { type: BlockEnum.Iteration, title: '迭代', desc: '' },
    })
    const center = node('mid', 226, 200)
    const right = node('right', 366, 200)
    expect(snapDrag([wide, center], [center], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
    expect(snapDrag([wide, right], [right], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('does not snap to middle or bottom edges', () => {
    const tall = node('tall', 80, 40, {
      width: 240,
      height: 228,
      data: { type: BlockEnum.Iteration, title: '迭代', desc: '' },
    })
    const middle = node('mid', 400, 103)
    const bottom = node('bottom', 400, 184)
    expect(snapDrag([tall, middle], [middle], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
    expect(snapDrag([tall, bottom], [bottom], 8)).toEqual({ dx: 0, dy: 0, lines: [] })
  })

  it('only draws the left guide when equal-width nodes snap in a column', () => {
    const nodes = [node('a', 80, 40), node('b', 86, 200)]
    const result = snapDrag(nodes, [nodes[1]!], 8)
    expect(result.dx).toBe(-6)
    expect(result.lines.filter((line) => line.axis === 'x').map((line) => line.value)).toEqual([80])
  })

  it('extends a shared edge guide through every aligned node', () => {
    const nodes = [node('a', 80, 40), node('b', 86, 200), node('c', 80, 400)]
    const result = snapDrag(nodes, [nodes[1]!], 8)
    expect(result.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ axis: 'x', value: 80, start: 40, end: 490 }),
      ]),
    )
  })

  it('snaps a canvas node to a container edge', () => {
    const container = node('loop', 400, 200, {
      width: 520,
      height: 228,
      data: { type: BlockEnum.Loop, title: '循环', desc: '' },
    })
    const dragged = node('out', 406, 40)
    const result = snapDrag([container, dragged], [dragged], 8)
    expect(result.dx).toBe(-6)
    expect(result.lines.some((line) => line.axis === 'x' && line.value === 400)).toBe(true)
  })

  it('snaps notes and anchors on the same edges as regular nodes', () => {
    const note = node('note', 80, 40, {
      width: 240,
      height: 98,
      data: { type: BlockEnum.Note, title: '注释', desc: '' },
    })
    const anchor = node('start', 86, 200, {
      width: 44,
      height: 44,
      data: { type: BlockEnum.LoopStart, title: '', desc: '' },
    })
    const result = snapDrag([note, anchor], [anchor], 8)
    expect(result.dx).toBe(-6)
  })
})
