import { describe, expect, it } from 'vitest'
import {
  ANCHOR_SIZE,
  CONTAINER_CHILD_EXTENT,
  CONTAINER_HEIGHT,
  CONTAINER_MIN_HEIGHT,
  CONTAINER_PADDING,
  CONTAINER_WIDTH,
  NODE_WIDTH,
} from '@mg/worker-flow-core/constants/workflow'
import { persistLayers, projectLayers } from '@mg/worker-flow-core/domain/canvas'
import {
  canChangeNode,
  canDeleteNode,
  canDuplicateNode,
  canResizeContainer,
  containerInnerInset,
  containerMembershipForParent,
  containerMembershipInGraph,
  edgeContainerFlags,
  fitParentContainer,
  minContainerSize,
  nodeFitsInContainer,
  scaleContainerSize,
} from '@mg/worker-flow-core/domain/container'
import {
  addNodeAfter,
  canConnect,
  changeNodeType,
  createStartGraph,
  duplicateNode,
  insertNodeOnEdge,
  patchNodeData,
  removeNode,
} from '@mg/worker-flow-core/domain/graph'
import { getUpstreamVars } from '@mg/worker-flow-core/domain/variable'
import { nodeAbsolutePosition } from '@mg/worker-flow-core/domain/canvas/layout'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { IfElseCase, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'

function withIteration(): WorkflowGraph {
  return addNodeAfter(createStartGraph('start-1'), {
    type: BlockEnum.Iteration,
    sourceId: 'start-1',
    nodeId: 'iter-1',
    startId: 'iter-start-1',
  }).graph
}

function withLoop(): WorkflowGraph {
  return addNodeAfter(createStartGraph('start-1'), {
    type: BlockEnum.Loop,
    sourceId: 'start-1',
    nodeId: 'loop-1',
    startId: 'loop-start-1',
    endId: 'loop-end-1',
  }).graph
}

describe('domain/container', () => {
  it('aligns the inner canvas with CONTAINER_PADDING on every side', () => {
    expect(containerInnerInset()).toEqual(CONTAINER_PADDING)
  })

  it('derives child membership from the parent Container type', () => {
    const iteration = {
      id: 'iter-1',
      data: { type: BlockEnum.Iteration, title: '', desc: '' },
    }
    const loop = {
      id: 'loop-1',
      data: { type: BlockEnum.Loop, title: '', desc: '' },
    }
    expect(containerMembershipForParent(iteration)).toEqual({
      isInIteration: true,
      isInLoop: false,
      iteration_id: 'iter-1',
      loop_id: undefined,
    })
    expect(containerMembershipForParent(loop)).toEqual({
      isInIteration: false,
      isInLoop: true,
      iteration_id: undefined,
      loop_id: 'loop-1',
    })
    expect(containerMembershipForParent(null)).toEqual({
      isInIteration: false,
      isInLoop: false,
      iteration_id: undefined,
      loop_id: undefined,
    })
    expect(containerMembershipInGraph([], 'missing')).toEqual(containerMembershipForParent(null))
  })

  it('derives edge flags from either endpoint', () => {
    const inside = { data: { type: BlockEnum.LLM, title: '', desc: '', isInIteration: true } }
    const outside = { data: { type: BlockEnum.Start, title: '', desc: '' } }
    expect(edgeContainerFlags(inside, outside)).toEqual({
      isInIteration: true,
      isInLoop: false,
    })
    expect(edgeContainerFlags(outside, outside)).toEqual({
      isInIteration: false,
      isInLoop: false,
    })
  })
  it('creates an iteration parent with a start child', () => {
    const graph = withIteration()
    const parent = graph.nodes.find((node) => node.id === 'iter-1')
    const start = graph.nodes.find((node) => node.id === 'iter-start-1')

    expect(graph.nodes).toHaveLength(3)
    expect(parent?.data.type).toBe(BlockEnum.Iteration)
    expect(parent?.width).toBe(520)
    expect(parent?.height).toBe(228)
    expect(
      parent && isNodeType(parent.data, BlockEnum.Iteration) && parent.data.start_node_id,
    ).toBe('iter-start-1')
    expect(start?.parentNode).toBe('iter-1')
    expect(start?.extent).toEqual(CONTAINER_CHILD_EXTENT)
    expect(start?.expandParent).toBe(false)
    expect(start?.zIndex).toBe((parent?.zIndex ?? 0) + 1)
    expect(start?.data.type).toBe(BlockEnum.IterationStart)
    expect(start?.data.isInIteration).toBe(true)
    expect(start?.data.iteration_id).toBe('iter-1')
    expect(graph.edges.some((edge) => edge.source === 'start-1' && edge.target === 'iter-1')).toBe(
      true,
    )
  })

  it('keeps inner nodes out of the header and frame', () => {
    const parent = { width: CONTAINER_WIDTH, height: CONTAINER_HEIGHT }
    expect(
      nodeFitsInContainer(parent, {
        position: { x: 0, y: 0 },
        width: 240,
        height: 90,
      }),
    ).toBe(false)
    expect(
      nodeFitsInContainer(parent, {
        position: { x: CONTAINER_PADDING.left, y: CONTAINER_PADDING.top },
        width: ANCHOR_SIZE,
        height: ANCHOR_SIZE,
      }),
    ).toBe(true)
  })

  it('creates a loop with start, end, and an inner edge', () => {
    const graph = withLoop()
    expect(graph.nodes.map((node) => node.data.type)).toEqual([
      BlockEnum.Start,
      BlockEnum.Loop,
      BlockEnum.LoopStart,
      BlockEnum.LoopEnd,
    ])
    expect(
      graph.edges.some((edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1'),
    ).toBe(true)
    const inner = graph.edges.find(
      (edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1',
    )
    expect(inner?.zIndex).toBe((graph.nodes.find((node) => node.id === 'loop-1')?.zIndex ?? 0) + 1)
  })

  it('keeps later top-level nodes above earlier containers and their children', () => {
    const both = addNodeAfter(withLoop(), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const loop = both.nodes.find((node) => node.id === 'loop-1')
    const loopEnd = both.nodes.find((node) => node.id === 'loop-end-1')
    const inner = both.edges.find(
      (edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1',
    )
    const iteration = both.nodes.find((node) => node.id === 'iter-1')
    const withLlm = addNodeAfter(both, {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const llm = withLlm.nodes.find((node) => node.id === 'llm-1')

    expect(iteration?.zIndex ?? 0).toBeGreaterThan(loop?.zIndex ?? 0)
    expect(iteration?.zIndex ?? 0).toBeGreaterThan((loopEnd?.zIndex ?? 0) + 1)
    expect(iteration?.zIndex ?? 0).toBeGreaterThan((inner?.zIndex ?? 0) + 1)
    expect(llm?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(llm?.zIndex ?? 0).toBeGreaterThan(
      (withLlm.nodes.find((node) => node.id === 'iter-start-1')?.zIndex ?? 0) + 1,
    )
  })

  it('temporarily raises a selected node above every other node', () => {
    const both = addNodeAfter(withLoop(), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const raised = projectLayers(both, 'loop-1')
    const loop = raised.nodes.find((node) => node.id === 'loop-1')
    const loopEnd = raised.nodes.find((node) => node.id === 'loop-end-1')
    const iteration = raised.nodes.find((node) => node.id === 'iter-1')
    const iterStart = raised.nodes.find((node) => node.id === 'iter-start-1')
    const restored = persistLayers(raised)
    const loopAfter = restored.nodes.find((node) => node.id === 'loop-1')
    const iterAfter = restored.nodes.find((node) => node.id === 'iter-1')

    expect(loop?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(loop?.zIndex ?? 0).toBeGreaterThan(iterStart?.zIndex ?? 0)
    expect(loopEnd?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(loopAfter?.zIndex).toBe(both.nodes.find((node) => node.id === 'loop-1')?.zIndex)
    expect(iterAfter?.zIndex).toBe(iteration?.zIndex)
    expect(iterAfter?.zIndex ?? 0).toBeGreaterThan(loopAfter?.zIndex ?? 0)
  })

  it('raises a container group when a nested child is selected', () => {
    const both = addNodeAfter(withLoop(), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const raised = projectLayers(both, 'loop-end-1')
    const loop = raised.nodes.find((node) => node.id === 'loop-1')
    const loopEnd = raised.nodes.find((node) => node.id === 'loop-end-1')
    const iteration = raised.nodes.find((node) => node.id === 'iter-1')
    const iterStart = raised.nodes.find((node) => node.id === 'iter-start-1')

    expect(loop?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(loopEnd?.zIndex ?? 0).toBeGreaterThan(iterStart?.zIndex ?? 0)
  })

  it('keeps later-added order after a temporary raise', () => {
    const both = addNodeAfter(withLoop(), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const raised = projectLayers(both, 'loop-1')
    const withLlm = addNodeAfter(raised, {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'llm-1',
    }).graph
    const persistent = persistLayers(withLlm)
    const llm = persistent.nodes.find((node) => node.id === 'llm-1')
    const loop = persistent.nodes.find((node) => node.id === 'loop-1')
    const iteration = persistent.nodes.find((node) => node.id === 'iter-1')
    const iterStart = persistent.nodes.find((node) => node.id === 'iter-start-1')

    expect(llm?.zIndex ?? 0).toBeGreaterThan(loop?.zIndex ?? 0)
    expect(llm?.zIndex ?? 0).toBeGreaterThan(iteration?.zIndex ?? 0)
    expect(llm?.zIndex ?? 0).toBeGreaterThan((iterStart?.zIndex ?? 0) + 1)
  })

  it('grows the container when an inner branch node adds cases', () => {
    const withIf = addNodeAfter(withLoop(), {
      type: BlockEnum.IfElse,
      sourceId: 'loop-start-1',
      nodeId: 'if-1',
    }).graph
    const before = withIf.nodes.find((node) => node.id === 'loop-1')
    const cases: IfElseCase[] = Array.from({ length: 7 }, (_, index) => ({
      case_id: index === 0 ? 'true' : `elif-${index}`,
      logical_operator: 'and',
      conditions: [],
    }))
    const next = fitParentContainer(patchNodeData(withIf, 'if-1', { cases }), 'if-1')
    const parent = next.nodes.find((node) => node.id === 'loop-1')
    const ifNode = next.nodes.find((node) => node.id === 'if-1')

    expect(parent?.height).toBeGreaterThan(before?.height ?? 0)
    expect(parent?.height).toBeGreaterThan(CONTAINER_HEIGHT)
    expect(parent && ifNode && nodeFitsInContainer(parent, ifNode)).toBe(true)
  })

  it('grows the container so a new inner node stays covered', () => {
    const first = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-1',
    }).graph
    const second = addNodeAfter(first, {
      type: BlockEnum.LLM,
      sourceId: 'llm-1',
      nodeId: 'llm-2',
    }).graph
    const parent = second.nodes.find((node) => node.id === 'iter-1')
    const llm2 = second.nodes.find((node) => node.id === 'llm-2')
    const occupiedRight = (llm2?.position.x ?? 0) + 240 + CONTAINER_PADDING.right
    const occupiedBottom = (llm2?.position.y ?? 0) + 90 + CONTAINER_PADDING.bottom

    expect(parent?.width).toBeGreaterThanOrEqual(occupiedRight)
    expect(parent?.height).toBeGreaterThanOrEqual(occupiedBottom)
    expect(parent?.style?.width).toBe(`${parent?.width}px`)
    expect(parent && llm2 && nodeFitsInContainer(parent, llm2)).toBe(true)
  })

  it('shifts later inner nodes when inserting on an inner edge', () => {
    const first = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-1',
    }).graph
    const llmBefore = first.nodes.find((node) => node.id === 'llm-1')
    const inserted = insertNodeOnEdge(first, {
      type: BlockEnum.Code,
      edgeId: 'iter-start-1-source-llm-1-target',
      nodeId: 'code-1',
    })
    const code = inserted.graph.nodes.find((node) => node.id === 'code-1')
    const llmAfter = inserted.graph.nodes.find((node) => node.id === 'llm-1')
    const parent = inserted.graph.nodes.find((node) => node.id === 'iter-1')

    expect(code?.parentNode).toBe('iter-1')
    expect(code?.position.x).toBe(llmBefore?.position.x)
    expect(llmAfter?.position.x).toBe((llmBefore?.position.x ?? 0) + 240 + 60)
    expect(parent?.width).toBeGreaterThanOrEqual(
      (llmAfter?.position.x ?? 0) + 240 + CONTAINER_PADDING.right,
    )
  })

  it('places a second inner node from the same source without overlapping', () => {
    const first = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-1',
    }).graph
    const second = addNodeAfter(first, {
      type: BlockEnum.Code,
      sourceId: 'iter-start-1',
      nodeId: 'code-1',
    }).graph
    const llm = second.nodes.find((node) => node.id === 'llm-1')
    const code = second.nodes.find((node) => node.id === 'code-1')
    const parent = second.nodes.find((node) => node.id === 'iter-1')
    const overlap =
      (llm?.position.x ?? 0) < (code?.position.x ?? 0) + 240 &&
      (code?.position.x ?? 0) < (llm?.position.x ?? 0) + 240 &&
      (llm?.position.y ?? 0) < (code?.position.y ?? 0) + 90 &&
      (code?.position.y ?? 0) < (llm?.position.y ?? 0) + 90

    expect(overlap).toBe(false)
    expect(
      second.edges.some((edge) => edge.source === 'iter-start-1' && edge.target === 'llm-1'),
    ).toBe(true)
    expect(
      second.edges.some((edge) => edge.source === 'iter-start-1' && edge.target === 'code-1'),
    ).toBe(true)
    expect(parent && llm && nodeFitsInContainer(parent, llm)).toBe(true)
    expect(parent && code && nodeFitsInContainer(parent, code)).toBe(true)
  })

  it('adds a loop child the same way as an outer node and keeps it inside', () => {
    const next = addNodeAfter(withLoop(), {
      type: BlockEnum.LLM,
      sourceId: 'loop-start-1',
      nodeId: 'llm-1',
    }).graph
    const llm = next.nodes.find((node) => node.id === 'llm-1')
    const parent = next.nodes.find((node) => node.id === 'loop-1')

    expect(llm?.parentNode).toBe('loop-1')
    expect(
      next.edges.some((edge) => edge.source === 'loop-start-1' && edge.target === 'llm-1'),
    ).toBe(true)
    expect(
      next.edges.find((edge) => edge.source === 'loop-start-1' && edge.target === 'llm-1')?.zIndex,
    ).toBe((parent?.zIndex ?? 0) + 1)
    expect(
      next.edges.some((edge) => edge.source === 'loop-start-1' && edge.target === 'loop-end-1'),
    ).toBe(true)
    expect(llm?.position.x).toBeGreaterThanOrEqual(CONTAINER_PADDING.left)
    expect(llm?.position.y).toBeGreaterThanOrEqual(CONTAINER_PADDING.top)
    expect(parent && llm && nodeFitsInContainer(parent, llm)).toBe(true)
  })

  it('focuses nested nodes from the parent origin', () => {
    const graph = addNodeAfter(withLoop(), {
      type: BlockEnum.LLM,
      sourceId: 'loop-start-1',
      nodeId: 'llm-1',
    }).graph
    const parent = graph.nodes.find((node) => node.id === 'loop-1')
    const llm = graph.nodes.find((node) => node.id === 'llm-1')
    expect(parent && llm).toBeTruthy()
    expect(nodeAbsolutePosition(graph.nodes, llm!)).toEqual({
      x: parent!.position.x + llm!.position.x,
      y: parent!.position.y + llm!.position.y,
    })
  })

  it('adds an inner node that inherits the container parent', () => {
    const next = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    })
    const llm = next.graph.nodes.find((node) => node.id === 'llm-in')
    expect(llm?.parentNode).toBe('iter-1')
    expect(llm?.expandParent).toBe(false)
    expect(llm?.data.isInIteration).toBe(true)
    expect(llm?.data.iteration_id).toBe('iter-1')
  })

  it('rejects end and nested containers inside a container', () => {
    const graph = withIteration()
    expect(
      addNodeAfter(graph, { type: BlockEnum.End, sourceId: 'iter-start-1', nodeId: 'end-1' })
        .nodeId,
    ).toBeNull()
    expect(
      addNodeAfter(graph, {
        type: BlockEnum.Iteration,
        sourceId: 'iter-start-1',
        nodeId: 'iter-2',
        startId: 'iter-start-2',
      }).nodeId,
    ).toBeNull()
    expect(
      addNodeAfter(graph, {
        type: BlockEnum.Loop,
        sourceId: 'iter-start-1',
        nodeId: 'loop-2',
        startId: 'loop-start-2',
        endId: 'loop-end-2',
      }).nodeId,
    ).toBeNull()
  })

  it('rejects connecting across the container boundary', () => {
    const graph = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph

    expect(canConnect(graph, 'start-1', 'llm-in')).toBe(false)
    expect(canConnect(graph, 'llm-in', 'start-1')).toBe(false)
    expect(canConnect(graph, 'llm-in', 'iter-1')).toBe(false)
    expect(canConnect(graph, 'iter-start-1', 'llm-in')).toBe(true)
  })

  it('rejects targeting start anchors or leaving from loop-end', () => {
    const graph = withLoop()
    expect(canConnect(graph, 'loop-end-1', 'loop-start-1')).toBe(false)
    expect(canConnect(graph, 'loop-1', 'loop-start-1')).toBe(false)
    expect(canConnect(graph, 'loop-start-1', 'loop-end-1')).toBe(true)
  })

  it('removes a container together with its children', () => {
    const graph = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph
    const next = removeNode(graph, 'iter-1')
    expect(next.nodes.map((node) => node.id)).toEqual(['start-1'])
    expect(next.edges).toHaveLength(0)
  })

  it('does not remove iteration-start or loop anchors', () => {
    expect(removeNode(withIteration(), 'iter-start-1').nodes).toHaveLength(3)
    expect(removeNode(withLoop(), 'loop-end-1').nodes).toHaveLength(4)
  })

  it('allows deleting, duplicating and changing a container itself', () => {
    const iteration = withIteration()
    const parent = iteration.nodes.find((node) => node.id === 'iter-1')
    expect(parent && canDeleteNode(parent)).toBe(true)
    expect(parent && canDuplicateNode(parent)).toBe(true)
    expect(parent && canChangeNode(parent)).toBe(true)
    const start = iteration.nodes.find((node) => node.id === 'iter-start-1')
    expect(start && canDeleteNode(start)).toBe(false)
    expect(start && canDuplicateNode(start)).toBe(false)
    expect(start && canChangeNode(start)).toBe(false)
    const workflowStart = iteration.nodes.find((node) => node.id === 'start-1')
    expect(workflowStart && canDeleteNode(workflowStart)).toBe(false)
    expect(workflowStart && canDuplicateNode(workflowStart)).toBe(false)
    expect(workflowStart && canChangeNode(workflowStart)).toBe(false)
  })

  it('duplicates a container together with its children', () => {
    const graph = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph
    const result = duplicateNode(graph, 'iter-1', 'iter-copy')
    expect(result.nodeId).toBe('iter-copy')
    const copy = result.graph.nodes.find((node) => node.id === 'iter-copy')
    const copiedStart = result.graph.nodes.find(
      (node) => node.parentNode === 'iter-copy' && node.data.type === BlockEnum.IterationStart,
    )
    const copiedLlm = result.graph.nodes.find(
      (node) => node.parentNode === 'iter-copy' && node.data.type === BlockEnum.LLM,
    )
    expect(copy?.data.type).toBe(BlockEnum.Iteration)
    expect(copiedStart?.id).not.toBe('iter-start-1')
    expect(copiedLlm).toBeTruthy()
    expect(
      copy && isNodeType(copy.data, BlockEnum.Iteration) ? copy.data.start_node_id : undefined,
    ).toBe(copiedStart?.id)
    expect(result.graph.nodes.filter((node) => node.parentNode === 'iter-1')).toHaveLength(2)
  })

  it('changing a container type drops its children', () => {
    const graph = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph
    const next = changeNodeType(graph, 'iter-1', BlockEnum.LLM)
    expect(next.nodes.find((node) => node.id === 'iter-1')?.data.type).toBe(BlockEnum.LLM)
    expect(next.nodes.some((node) => node.parentNode === 'iter-1')).toBe(false)
    expect(next.nodes.some((node) => node.id === 'iter-start-1')).toBe(false)
    expect(next.nodes.some((node) => node.id === 'llm-in')).toBe(false)
  })

  it('does not shrink below a regular node', () => {
    const children = withIteration().nodes.filter((node) => node.parentNode === 'iter-1')
    const min = minContainerSize(children)
    expect(min.width).toBeGreaterThanOrEqual(NODE_WIDTH)
    expect(min.height).toBeGreaterThanOrEqual(CONTAINER_MIN_HEIGHT)
    expect(canResizeContainer(children, { width: NODE_WIDTH - 1, height: min.height })).toBe(false)
    expect(
      canResizeContainer(children, { width: min.width, height: CONTAINER_MIN_HEIGHT - 1 }),
    ).toBe(false)
  })

  it('cannot shrink below the inner node bounds', () => {
    const graph = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph
    const children = graph.nodes.filter((node) => node.parentNode === 'iter-1')
    const content = minContainerSize(children)
    const llm = children.find((node) => node.id === 'llm-in')
    const occupiedRight = (llm?.position.x ?? 0) + (llm?.width ?? 240) + CONTAINER_PADDING.right
    const occupiedBottom = (llm?.position.y ?? 0) + (llm?.height ?? 90) + CONTAINER_PADDING.bottom

    expect(content.width).toBe(occupiedRight)
    expect(content.height).toBe(occupiedBottom)
    expect(canResizeContainer(children, content)).toBe(true)
    expect(canResizeContainer(children, { width: content.width - 8, height: content.height })).toBe(
      false,
    )
    expect(canResizeContainer(children, { width: content.width, height: content.height - 8 })).toBe(
      false,
    )
  })

  it('resizes a container from the bottom-right without dropping below the floor', () => {
    const start = { width: 520, height: 228 }
    const min = { width: 260, height: 114 }
    const grown = scaleContainerSize(start, { x: 52, y: 0 }, min)
    const shrunk = scaleContainerSize(start, { x: -400, y: -400 }, min)

    expect(grown.width).toBe(572)
    expect(grown.height).toBe(228)
    expect(shrunk.width).toBe(min.width)
    expect(shrunk.height).toBe(min.height)
  })

  it('keeps the current aspect ratio when computing the shrink floor', () => {
    const children = withIteration().nodes.filter((node) => node.parentNode === 'iter-1')
    const current = { width: 520, height: 228 }
    const content = minContainerSize(children)
    const min = minContainerSize(children, current)

    expect(min.width / min.height).toBeCloseTo(current.width / current.height)
    expect(min.width).toBeGreaterThanOrEqual(content.width)
    expect(min.height).toBeGreaterThanOrEqual(content.height)
  })

  it('exposes iteration-start vars to inner nodes plus outer upstream', () => {
    const graph = addNodeAfter(withIteration(), {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph
    const vars = getUpstreamVars(graph, 'llm-in')
    expect(vars.map((item) => item.nodeId)).toEqual(['iter-start-1', 'start-1'])
    expect(vars[0]?.vars.map((item) => item.variable)).toEqual(['item', 'index'])
  })
})
