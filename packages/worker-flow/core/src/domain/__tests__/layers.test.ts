import { describe, expect, it } from 'vitest'
import {
  EDGE_Z_INDEX,
  LAYER_LIFT,
  NODE_Z_STEP,
  NOTE_Z_INDEX,
  PROCESS_Z_BASE,
} from '@mg/worker-flow-core/constants/workflow'
import { addFreeNode, addNodeAfter, createStartGraph } from '@mg/worker-flow-core/domain/graph'
import { persistLayers, presentGraph, projectLayers } from '@mg/worker-flow-core/domain/canvas'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

function withLoopAndIteration() {
  const loop = addNodeAfter(createStartGraph('start-1'), {
    type: BlockEnum.Loop,
    sourceId: 'start-1',
    nodeId: 'loop-1',
    startId: 'loop-start-1',
    endId: 'loop-end-1',
  }).graph
  return addNodeAfter(loop, {
    type: BlockEnum.Iteration,
    sourceId: 'start-1',
    nodeId: 'iter-1',
    startId: 'iter-start-1',
  }).graph
}

describe('domain/layers', () => {
  it('keeps later top-level nodes above earlier containers and their children', () => {
    const graph = addNodeAfter(withLoopAndIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const loop = graph.nodes.find((node) => node.id === 'loop-1')
    const loopEnd = graph.nodes.find((node) => node.id === 'loop-end-1')
    const inner = graph.edges.find(
      (edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1',
    )
    const iteration = graph.nodes.find((node) => node.id === 'iter-1')
    const iterStart = graph.nodes.find((node) => node.id === 'iter-start-1')
    const llm = graph.nodes.find((node) => node.id === 'llm-1')

    expect(iteration?.zIndex ?? 0).toBeGreaterThan(loop?.zIndex ?? 0)
    expect(iteration?.zIndex ?? 0).toBeGreaterThan((loopEnd?.zIndex ?? 0) + 1)
    expect(iteration?.zIndex ?? 0).toBeGreaterThan((inner?.zIndex ?? 0) + 1)
    expect(llm?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(llm?.zIndex ?? 0).toBeGreaterThan((iterStart?.zIndex ?? 0) + 1)
  })

  it('keeps container below inner edges below child stored z, with stride 3', () => {
    const graph = withLoopAndIteration()
    const loop = graph.nodes.find((node) => node.id === 'loop-1')
    const loopEnd = graph.nodes.find((node) => node.id === 'loop-end-1')
    const inner = graph.edges.find(
      (edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1',
    )

    expect(loop?.stack).toBe(1)
    expect(loop?.zIndex).toBe(PROCESS_Z_BASE + 1 * NODE_Z_STEP)
    expect(graph.nodes.find((node) => node.id === 'start-1')?.zIndex).toBe(PROCESS_Z_BASE)
    expect(inner?.zIndex).toBe((loop?.zIndex ?? 0) + 1)
    expect(loopEnd?.zIndex).toBe((loop?.zIndex ?? 0) + 1)
  })

  it('never writes LAYER_LIFT into a persisted graph', () => {
    const graph = withLoopAndIteration()
    const raised = projectLayers(graph, 'loop-1')
    const persistent = persistLayers(raised)
    const loop = raised.nodes.find((node) => node.id === 'loop-1')
    const loopEnd = raised.nodes.find((node) => node.id === 'loop-end-1')
    const inner = raised.edges.find(
      (edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1',
    )

    expect(loop?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(loopEnd?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(inner?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(persistent.nodes.every((node) => (node.zIndex ?? 0) < LAYER_LIFT)).toBe(true)
    expect(persistent.edges.every((edge) => (edge.zIndex ?? 0) < LAYER_LIFT)).toBe(true)
    expect(persistent.nodes.find((node) => node.id === 'loop-1')?.stack).toBe(loop?.stack)
  })

  it('raises a whole container group when a nested child is selected', () => {
    const graph = withLoopAndIteration()
    const raised = projectLayers(graph, 'loop-end-1')
    const loop = raised.nodes.find((node) => node.id === 'loop-1')
    const loopEnd = raised.nodes.find((node) => node.id === 'loop-end-1')
    const iteration = raised.nodes.find((node) => node.id === 'iter-1')
    const iterStart = raised.nodes.find((node) => node.id === 'iter-start-1')

    expect(loop?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(loopEnd?.zIndex ?? 0).toBeGreaterThan(iterStart?.zIndex ?? 0)
  })

  it('restores the original stack order after a temporary raise', () => {
    const graph = withLoopAndIteration()
    const raised = projectLayers(graph, 'loop-1')
    const restored = persistLayers(raised)
    const loop = restored.nodes.find((node) => node.id === 'loop-1')
    const iteration = restored.nodes.find((node) => node.id === 'iter-1')

    expect(loop?.zIndex).toBe(graph.nodes.find((node) => node.id === 'loop-1')?.zIndex)
    expect(iteration?.zIndex).toBe(graph.nodes.find((node) => node.id === 'iter-1')?.zIndex)
    expect(iteration?.zIndex ?? 0).toBeGreaterThan(loop?.zIndex ?? 0)
  })

  it('assigns the next stack from existing stacks, not from a lifted zIndex', () => {
    const raised = projectLayers(withLoopAndIteration(), 'loop-1')
    const withLlm = addNodeAfter(raised, {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const llm = withLlm.nodes.find((node) => node.id === 'llm-1')
    const loop = withLlm.nodes.find((node) => node.id === 'loop-1')
    const iteration = withLlm.nodes.find((node) => node.id === 'iter-1')
    const iterStart = withLlm.nodes.find((node) => node.id === 'iter-start-1')

    expect(llm?.zIndex ?? 0).toBeLessThan(LAYER_LIFT)
    expect(llm?.zIndex ?? 0).toBeGreaterThan(loop?.zIndex ?? 0)
    expect(llm?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(llm?.zIndex ?? 0).toBeGreaterThan((iterStart?.zIndex ?? 0) + 1)
  })

  it('keeps notes on the note band', () => {
    const result = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.Note,
      position: { x: 40, y: 40 },
      nodeId: 'note-1',
    })
    const note = result.graph.nodes.find((node) => node.id === 'note-1')
    const start = result.graph.nodes.find((node) => node.id === 'start-1')
    expect(note?.zIndex).toBe(NOTE_Z_INDEX)
    expect(note?.stack).toBeUndefined()
    expect(start?.zIndex ?? 0).toBeGreaterThan(NOTE_Z_INDEX)
    expect(
      projectLayers(result.graph, 'note-1').nodes.find((node) => node.id === 'note-1')?.zIndex,
    ).toBe(NOTE_Z_INDEX)

    const lifted = projectLayers(result.graph, 'start-1')
    const liftedNote = lifted.nodes.find((node) => node.id === 'note-1')
    const liftedStart = lifted.nodes.find((node) => node.id === 'start-1')
    expect(liftedNote?.zIndex).toBe(NOTE_Z_INDEX)
    expect(liftedStart?.zIndex ?? 0).toBeGreaterThan(NOTE_Z_INDEX)
  })

  it('keeps top-level edges above notes and below process nodes', () => {
    const withLlm = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const result = addFreeNode(withLlm, {
      type: BlockEnum.Note,
      position: { x: 40, y: 40 },
      nodeId: 'note-1',
    })
    const note = result.graph.nodes.find((node) => node.id === 'note-1')
    const start = result.graph.nodes.find((node) => node.id === 'start-1')
    const edge = result.graph.edges.find(
      (item) => item.source === 'start-1' && item.target === 'llm-1',
    )

    expect(edge?.zIndex).toBe(EDGE_Z_INDEX)
    expect(EDGE_Z_INDEX).toBeGreaterThan(NOTE_Z_INDEX)
    expect(edge?.zIndex ?? 0).toBeGreaterThan(note?.zIndex ?? 0)
    expect(start?.zIndex ?? 0).toBeGreaterThan(edge?.zIndex ?? 0)
    expect(start?.zIndex).toBe(PROCESS_Z_BASE)
  })

  it('reuses the same graph when lift is already applied', () => {
    const graph = withLoopAndIteration()
    expect(persistLayers(graph)).toBe(graph)

    const raised = projectLayers(graph, 'loop-1')
    expect(projectLayers(raised, 'loop-1')).toBe(raised)
    expect(projectLayers(raised, 'loop-end-1')).toBe(raised)
    expect(persistLayers(raised)).not.toBe(raised)

    const restored = persistLayers(raised)
    expect(persistLayers(restored)).toBe(restored)
  })

  it('keeps unchanged node and edge identities when lifting another root', () => {
    const graph = addNodeAfter(withLoopAndIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const raised = projectLayers(graph, 'loop-1')
    const llmBefore = raised.nodes.find((node) => node.id === 'llm-1')
    const next = projectLayers(raised, 'iter-1')
    expect(next.nodes.find((node) => node.id === 'llm-1')).toBe(llmBefore)
    expect(next).not.toBe(raised)
  })

  it('presents a graph by persisting stacks then applying lift', () => {
    const graph = withLoopAndIteration()
    const presented = presentGraph(graph, 'loop-1')
    const loop = presented.nodes.find((node) => node.id === 'loop-1')
    const persistent = persistLayers(presented)
    expect((loop?.zIndex ?? 0) >= LAYER_LIFT).toBe(true)
    expect((persistent.nodes.find((node) => node.id === 'loop-1')?.zIndex ?? 0) < LAYER_LIFT).toBe(
      true,
    )
    expect(presentGraph(presented, 'loop-1')).toBe(presented)
  })

  it('raises boxed roots together and leaves unselected stacks untouched', () => {
    const graph = addNodeAfter(withLoopAndIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const startBefore = graph.nodes.find((node) => node.id === 'start-1')
    const iterationBefore = graph.nodes.find((node) => node.id === 'iter-1')
    const loopBefore = graph.nodes.find((node) => node.id === 'loop-1')
    const llmBefore = graph.nodes.find((node) => node.id === 'llm-1')
    const raised = projectLayers(graph, ['loop-1', 'llm-1'])
    const start = raised.nodes.find((node) => node.id === 'start-1')
    const iteration = raised.nodes.find((node) => node.id === 'iter-1')
    const loop = raised.nodes.find((node) => node.id === 'loop-1')
    const llm = raised.nodes.find((node) => node.id === 'llm-1')

    expect(start).toBe(startBefore)
    expect(iteration).toBe(iterationBefore)
    expect(loop?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(llm?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(iteration?.zIndex ?? 0).toBeLessThan(LAYER_LIFT)
    expect(loop?.stack).toBe(loopBefore?.stack)
    expect(llm?.stack).toBe(llmBefore?.stack)
    expect(iteration?.zIndex).toBe(iterationBefore?.zIndex)
    expect(projectLayers(raised, ['llm-1', 'loop-1'])).toBe(raised)

    const restored = persistLayers(raised)
    expect(restored.nodes.find((node) => node.id === 'start-1')?.zIndex).toBe(startBefore?.zIndex)
    expect(restored.nodes.find((node) => node.id === 'iter-1')?.zIndex).toBe(
      iterationBefore?.zIndex,
    )
    expect(restored.nodes.find((node) => node.id === 'loop-1')?.zIndex).toBe(loopBefore?.zIndex)
    expect(restored.nodes.find((node) => node.id === 'llm-1')?.zIndex).toBe(llmBefore?.zIndex)
  })

  it('drops a previous lift when presenting a different boxed set', () => {
    const graph = addNodeAfter(withLoopAndIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const loopLifted = presentGraph(graph, 'loop-1')
    const boxed = presentGraph(loopLifted, ['iter-1', 'llm-1'])
    const loop = boxed.nodes.find((node) => node.id === 'loop-1')
    const iteration = boxed.nodes.find((node) => node.id === 'iter-1')
    const llm = boxed.nodes.find((node) => node.id === 'llm-1')

    expect(loop?.zIndex).toBe(graph.nodes.find((node) => node.id === 'loop-1')?.zIndex)
    expect(iteration?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(llm?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(presentGraph(boxed, ['llm-1', 'iter-1'])).toBe(boxed)
  })

  it('lifts a single dragged root above the click-selected root and leaves others untouched', () => {
    const graph = addNodeAfter(withLoopAndIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const selected = presentGraph(graph, 'loop-1')
    const iterationBefore = selected.nodes.find((node) => node.id === 'iter-1')
    const dragged = presentGraph(selected, 'loop-1', 'llm-1')
    const loop = dragged.nodes.find((node) => node.id === 'loop-1')
    const llm = dragged.nodes.find((node) => node.id === 'llm-1')
    const iteration = dragged.nodes.find((node) => node.id === 'iter-1')

    expect(llm?.zIndex ?? 0).toBeGreaterThanOrEqual(2 * LAYER_LIFT)
    expect(llm?.zIndex ?? 0).toBeGreaterThan(loop?.zIndex ?? 0)
    expect(loop?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(loop?.zIndex ?? 0).toBeLessThan(2 * LAYER_LIFT)
    expect(iteration).toBe(iterationBefore)
    expect(iteration?.zIndex ?? 0).toBeLessThan(LAYER_LIFT)
    expect(presentGraph(dragged, 'loop-1', 'llm-1')).toBe(dragged)
    expect(persistLayers(dragged).nodes.every((node) => (node.zIndex ?? 0) < LAYER_LIFT)).toBe(true)

    const restored = presentGraph(dragged, 'loop-1')
    expect(restored.nodes.find((node) => node.id === 'loop-1')?.zIndex ?? 0).toBeGreaterThan(
      restored.nodes.find((node) => node.id === 'llm-1')?.zIndex ?? 0,
    )
    expect(restored.nodes.find((node) => node.id === 'iter-1')).toBe(iterationBefore)
  })
})
