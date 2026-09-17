import { describe, expect, it } from 'vitest'
import {
  addNodeAfter,
  createStartGraph,
  insertNodeOnEdge,
  addFreeNode,
} from '@mg/worker-flow-core/domain/graph'
import { nodeFitsInContainer } from '@mg/worker-flow-core/domain/container'
import { organizeFocusNodeId, organizeLayout } from '@mg/worker-flow-core/domain/canvas'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'
import { CONTAINER_PADDING } from '@mg/worker-flow-core/constants/workflow'

function byId(graph: WorkflowGraph, id: string) {
  return graph.nodes.find((node) => node.id === id)
}

function scramble(graph: WorkflowGraph, positions: Record<string, { x: number; y: number }>) {
  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      const position = positions[node.id]
      return position ? { ...node, position } : node
    }),
  }
}

function chain(): WorkflowGraph {
  const llm = addNodeAfter(createStartGraph('start-1'), {
    type: BlockEnum.LLM,
    sourceId: 'start-1',
    nodeId: 'llm-1',
  }).graph
  return addNodeAfter(llm, {
    type: BlockEnum.End,
    sourceId: 'llm-1',
    nodeId: 'end-1',
  }).graph
}

describe('domain/organize', () => {
  it('returns the same graph when a single start node is already at layout origin', () => {
    const base = createStartGraph('start-1')
    const graph = {
      ...base,
      nodes: base.nodes.map((node) => ({
        ...node,
        position: { x: 0, y: 0 },
      })),
    }
    expect(organizeLayout(graph)).toBe(graph)
  })

  it('lays out a chain left to right and keeps a straight row', () => {
    const next = organizeLayout(
      scramble(chain(), {
        'start-1': { x: 800, y: 40 },
        'llm-1': { x: 10, y: 400 },
        'end-1': { x: 200, y: 20 },
      }),
    )
    const start = byId(next, 'start-1')!
    const llm = byId(next, 'llm-1')!
    const end = byId(next, 'end-1')!
    expect(start.position.x).toBeLessThan(llm.position.x)
    expect(llm.position.x).toBeLessThan(end.position.x)
    expect(llm.position.y).toBe(start.position.y)
    expect(end.position.y).toBe(start.position.y)
  })

  it('keeps IF above ELSE when organizing a branch node', () => {
    const branched = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.IfElse,
      sourceId: 'start-1',
      nodeId: 'if-1',
    }).graph
    const withThen = addNodeAfter(branched, {
      type: BlockEnum.LLM,
      sourceId: 'if-1',
      sourceHandle: 'true',
      nodeId: 'then-1',
    }).graph
    const withElse = addNodeAfter(withThen, {
      type: BlockEnum.Code,
      sourceId: 'if-1',
      sourceHandle: 'false',
      nodeId: 'else-1',
    }).graph
    const next = organizeLayout(
      scramble(withElse, {
        'start-1': { x: 600, y: 10 },
        'if-1': { x: 0, y: 0 },
        'then-1': { x: 40, y: 500 },
        'else-1': { x: 80, y: 20 },
      }),
    )
    const thenNode = byId(next, 'then-1')!
    const elseNode = byId(next, 'else-1')!
    expect(thenNode.position.x).toBe(elseNode.position.x)
    expect(thenNode.position.y).toBeLessThan(elseNode.position.y)
  })

  it('leaves notes where they are', () => {
    const withNote = addFreeNode(chain(), {
      type: BlockEnum.Note,
      position: { x: 12, y: 34 },
      nodeId: 'note-1',
    }).graph
    const next = organizeLayout(
      scramble(withNote, {
        'start-1': { x: 900, y: 10 },
        'llm-1': { x: 20, y: 400 },
        'end-1': { x: 40, y: 80 },
      }),
    )
    expect(byId(next, 'note-1')?.position).toEqual({ x: 12, y: 34 })
  })

  it('organizes nodes inside a container without overflowing the frame', () => {
    const iteration = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const inner = addNodeAfter(iteration, {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'inner-llm',
    }).graph
    const next = organizeLayout(
      scramble(inner, {
        'iter-start-1': { x: 200, y: 180 },
        'inner-llm': { x: 20, y: 20 },
      }),
    )
    const start = byId(next, 'iter-start-1')!
    const llm = byId(next, 'inner-llm')!
    const parent = byId(next, 'iter-1')!
    expect(start.position.x).toBe(CONTAINER_PADDING.left)
    expect(llm.position.x).toBeGreaterThan(start.position.x)
    expect(llm.parentNode).toBe('iter-1')
    expectChildrenInside(parent, [start, llm])
  })

  it('keeps loop children inside after organize even when they are taller than the start', () => {
    const loop = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Loop,
      sourceId: 'start-1',
      nodeId: 'loop-1',
      startId: 'loop-start-1',
      endId: 'loop-end-1',
    }).graph
    const innerEdge = loop.edges.find(
      (edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1',
    )!
    const withInner = insertNodeOnEdge(loop, {
      type: BlockEnum.LLM,
      edgeId: innerEdge.id,
      nodeId: 'inner-llm',
    }).graph
    const next = organizeLayout(
      scramble(withInner, {
        'loop-start-1': { x: 200, y: 20 },
        'inner-llm': { x: 10, y: 180 },
        'loop-end-1': { x: 40, y: 10 },
      }),
    )
    const parent = byId(next, 'loop-1')!
    const children = next.nodes.filter((node) => node.parentNode === 'loop-1')
    expect(children.map((node) => node.id).sort()).toEqual(
      ['inner-llm', 'loop-end-1', 'loop-start-1'].sort(),
    )
    expectChildrenInside(parent, children)
    expect(byId(next, 'loop-start-1')!.position.x).toBeLessThan(byId(next, 'inner-llm')!.position.x)
    expect(byId(next, 'inner-llm')!.position.x).toBeLessThan(byId(next, 'loop-end-1')!.position.x)
  })

  it('keeps if/else branches inside a loop after organize', () => {
    const loop = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Loop,
      sourceId: 'start-1',
      nodeId: 'loop-1',
      startId: 'loop-start-1',
      endId: 'loop-end-1',
    }).graph
    const branched = addNodeAfter(loop, {
      type: BlockEnum.IfElse,
      sourceId: 'loop-start-1',
      nodeId: 'if-1',
    }).graph
    const withThen = addNodeAfter(branched, {
      type: BlockEnum.LLM,
      sourceId: 'if-1',
      sourceHandle: 'true',
      nodeId: 'then-1',
    }).graph
    const withElse = addNodeAfter(withThen, {
      type: BlockEnum.Code,
      sourceId: 'if-1',
      sourceHandle: 'false',
      nodeId: 'else-1',
    }).graph
    const next = organizeLayout(
      scramble(withElse, {
        'loop-start-1': { x: 240, y: 10 },
        'if-1': { x: 20, y: 200 },
        'then-1': { x: 80, y: 20 },
        'else-1': { x: 40, y: 8 },
        'loop-end-1': { x: 12, y: 12 },
      }),
    )
    const parent = byId(next, 'loop-1')!
    const children = next.nodes.filter((node) => node.parentNode === 'loop-1')
    expectChildrenInside(parent, children)
    expect(byId(next, 'then-1')!.position.y).toBeLessThan(byId(next, 'else-1')!.position.y)
  })

  it('does not pin loop-end as the inner origin', () => {
    const loop = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Loop,
      sourceId: 'start-1',
      nodeId: 'loop-1',
      startId: 'loop-start-1',
      endId: 'loop-end-1',
    }).graph
    const reordered = {
      ...loop,
      nodes: [
        ...loop.nodes.filter((node) => node.id === 'loop-end-1'),
        ...loop.nodes.filter((node) => node.id !== 'loop-end-1'),
      ],
    }
    const next = organizeLayout(reordered)
    const parent = byId(next, 'loop-1')!
    const children = next.nodes.filter((node) => node.parentNode === 'loop-1')
    expectChildrenInside(parent, children)
    expect(byId(next, 'loop-start-1')!.position.x).toBeLessThan(
      byId(next, 'loop-end-1')!.position.x,
    )
  })

  it('stacks disconnected components without overlapping', () => {
    const extra = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      position: { x: 40, y: 900 },
      nodeId: 'loose-1',
    }).graph
    const next = organizeLayout(extra)
    const start = byId(next, 'start-1')!
    const loose = byId(next, 'loose-1')!
    const startBox = box(start)
    const looseBox = box(loose)
    const overlap =
      startBox.x < looseBox.x + looseBox.w &&
      looseBox.x < startBox.x + startBox.w &&
      startBox.y < looseBox.y + looseBox.h &&
      looseBox.y < startBox.y + startBox.h
    expect(overlap).toBe(false)
  })

  it('focuses the start node after organize', () => {
    expect(organizeFocusNodeId(chain())).toBe('start-1')
    expect(organizeFocusNodeId(createStartGraph('start-1'))).toBe('start-1')
  })

  it('normalizes the organized graph to the origin', () => {
    const next = organizeLayout(
      scramble(chain(), {
        'start-1': { x: 800, y: 40 },
        'llm-1': { x: 10, y: 400 },
        'end-1': { x: 200, y: 20 },
      }),
    )
    const roots = next.nodes.filter((node) => !node.parentNode)
    const minX = Math.min(...roots.map((node) => node.position.x))
    const minY = Math.min(...roots.map((node) => node.position.y))
    expect(minX).toBe(0)
    expect(minY).toBe(0)
  })
})

function box(node: WorkflowNode) {
  return {
    x: node.position.x,
    y: node.position.y,
    w: node.width ?? 240,
    h: node.height ?? 90,
  }
}

function expectChildrenInside(parent: WorkflowNode, children: WorkflowNode[]) {
  for (const child of children) {
    expect(nodeFitsInContainer(parent, child), `${child.id} should stay inside ${parent.id}`).toBe(
      true,
    )
  }
}
