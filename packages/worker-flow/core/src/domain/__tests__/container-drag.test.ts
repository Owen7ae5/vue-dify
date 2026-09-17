import { describe, expect, it } from 'vitest'
import {
  CONTAINER_CHILD_EXTENT,
  CONTAINER_HEIGHT,
  CONTAINER_WIDTH,
  NODE_HEIGHT,
  NODE_WIDTH,
} from '@mg/worker-flow-core/constants/workflow'
import { addFreeNode, addNodeAfter, createStartGraph } from '@mg/worker-flow-core/domain/graph'
import {
  isDraggingNestedScope,
  nestedScopePinIds,
  persistLayers,
  presentGraph,
  shouldRenderOnlyVisibleElements,
  withNestedScopePinned,
} from '@mg/worker-flow-core/domain/canvas'
import { nodeAbsolutePosition } from '@mg/worker-flow-core/domain/canvas/layout'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'

const LEFT_PAD = CONTAINER_CHILD_EXTENT.padding[3]

function dragDeltaX(parent: WorkflowNode) {
  return (parent.width ?? CONTAINER_WIDTH) + NODE_WIDTH
}

function nestedOf(graph: WorkflowGraph, parentId: string) {
  return graph.nodes.filter((node) => node.parentNode === parentId)
}

function translateParent(graph: WorkflowGraph, parentId: string, delta: { x: number; y: number }) {
  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      if (node.id !== parentId) return node
      return {
        ...node,
        position: { x: node.position.x + delta.x, y: node.position.y + delta.y },
      }
    }),
  }
}

/**
 * vue-flow 把子节点 remount 回父盒时，用（可能过期的）computedPosition 做 extent 夹取。
 * 这不是我们的生产代码，是「子节点被裁掉后坐标冻结」会触发的失败模式。
 */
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

function boxOf(node: WorkflowNode, fallback: { width: number; height: number }) {
  return {
    width: node.width ?? fallback.width,
    height: node.height ?? fallback.height,
  }
}

function firstIteration(graph: WorkflowGraph) {
  const parent = graph.nodes.find((node) => node.data.type === BlockEnum.Iteration)
  expect(parent, 'fixture 必须含 Iteration，否则回归覆盖不到容器拖拽').toBeTruthy()
  return parent!
}

/** 一个 Iteration + N 个内部 LLM，供容器拖拽回归。 */
function iterationWithChildren(childCount = 10) {
  let graph = addNodeAfter(createStartGraph('start-1'), {
    type: BlockEnum.Iteration,
    sourceId: 'start-1',
    nodeId: 'iter-1',
    startId: 'iter-start-1',
  }).graph
  let sourceId = 'iter-start-1'
  for (let index = 0; index < childCount; index++) {
    const nodeId = `llm-${index}`
    graph = addNodeAfter(graph, {
      type: BlockEnum.LLM,
      sourceId,
      nodeId,
    }).graph
    sourceId = nodeId
  }
  return graph
}

describe('容器拖拽坐标冻结回归', () => {
  it('容器本身、以及已在容器内的节点，都属于 nested drag scope', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const withLoop = addNodeAfter(graph, {
      type: BlockEnum.Loop,
      sourceId: 'start-1',
      nodeId: 'loop-1',
      startId: 'loop-start-1',
      endId: 'loop-end-1',
    }).graph
    const withInner = addNodeAfter(withLoop, {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-1',
    }).graph
    const withTop = addNodeAfter(withInner, {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'top-llm',
    }).graph

    const iteration = withTop.nodes.find((node) => node.id === 'iter-1')!
    const loop = withTop.nodes.find((node) => node.id === 'loop-1')!
    const start = withTop.nodes.find((node) => node.id === 'start-1')!
    const inner = withTop.nodes.find((node) => node.id === 'llm-1')!
    const top = withTop.nodes.find((node) => node.id === 'top-llm')!

    expect(isDraggingNestedScope(iteration)).toBe(true)
    expect(isDraggingNestedScope(loop)).toBe(true)
    expect(isDraggingNestedScope(inner)).toBe(true)
    expect(isDraggingNestedScope(withTop.nodes.find((node) => node.id === 'iter-start-1')!)).toBe(
      true,
    )
    expect(isDraggingNestedScope(start)).toBe(false)
    expect(isDraggingNestedScope(top)).toBe(false)
  })

  it('nested scope 拖拽保持裁剪，只钉该容器的子孙', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const withInner = addNodeAfter(graph, {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-1',
    }).graph
    const withTop = addNodeAfter(withInner, {
      type: BlockEnum.LLM,
      sourceId: 'iter-1',
      nodeId: 'top-llm',
    }).graph
    const iteration = withTop.nodes.find((node) => node.id === 'iter-1')!
    const inner = withTop.nodes.find((node) => node.id === 'llm-1')!
    const top = withTop.nodes.find((node) => node.id === 'top-llm')!

    expect(isDraggingNestedScope(iteration)).toBe(true)
    expect(isDraggingNestedScope(inner)).toBe(true)
    expect(isDraggingNestedScope(top)).toBe(false)
    expect(shouldRenderOnlyVisibleElements({ capturingCanvas: false })).toBe(true)

    const containerPins = nestedScopePinIds(withTop.nodes, iteration)
    expect(containerPins.sort()).toEqual(['iter-start-1', 'llm-1'])
    expect(nestedScopePinIds(withTop.nodes, inner)).toEqual([])
    expect(nestedScopePinIds(withTop.nodes, top)).toEqual([])

    const pinned = withNestedScopePinned(withTop, 'iter-1')
    expect(
      pinned.nodes
        .filter((node) => node.dragging)
        .map((node) => node.id)
        .sort(),
    ).toEqual(['iter-start-1', 'llm-1'])
    expect(pinned.nodes.find((node) => node.id === 'top-llm')?.dragging).toBeUndefined()
    expect(persistLayers(pinned).nodes.every((node) => !node.dragging)).toBe(true)
    expect(withNestedScopePinned(pinned, null).nodes.every((node) => !node.dragging)).toBe(true)
    expect(presentGraph(pinned, 'iter-1').nodes.every((node) => !node.dragging)).toBe(true)
  })

  it('拖一个 Iteration 只钉它自己的子孙，不把同图其它节点挂上', () => {
    let graph = iterationWithChildren(10)
    for (let index = 0; index < 20; index++) {
      graph = addFreeNode(graph, {
        type: BlockEnum.LLM,
        position: { x: 40 + index * 20, y: 400 },
        nodeId: `top-${index}`,
      }).graph
    }
    const parent = firstIteration(graph)
    const nested = nestedOf(graph, parent.id)
    expect(nested).toHaveLength(11)

    const pins = nestedScopePinIds(graph.nodes, parent)
    expect(pins).toHaveLength(11)
    expect(new Set(pins)).toEqual(new Set(nested.map((node) => node.id)))

    const pinned = withNestedScopePinned(graph, parent.id)
    const draggingIds = pinned.nodes.filter((node) => node.dragging).map((node) => node.id)
    expect(draggingIds).toHaveLength(11)
    expect(pinned.nodes.filter((node) => !node.dragging)).toHaveLength(graph.nodes.length - 11)
    expect(shouldRenderOnlyVisibleElements({ capturingCanvas: false })).toBe(true)
  })

  it('拖动含 10 子节点的 Iteration 平移后，子节点相对坐标不变、绝对坐标跟随', () => {
    const graph = iterationWithChildren(10)
    const parent = firstIteration(graph)
    const nested = nestedOf(graph, parent.id)
    const llms = nested.filter((node) => node.data.type === BlockEnum.LLM)
    expect(llms).toHaveLength(10)
    expect(nested.some((node) => node.position.x !== LEFT_PAD)).toBe(true)

    const delta = { x: dragDeltaX(parent), y: 0 }
    const relatives = new Map(nested.map((node) => [node.id, { ...node.position }]))
    const absBefore = new Map(
      nested.map((node) => [node.id, nodeAbsolutePosition(graph.nodes, node)]),
    )

    const moved = translateParent(graph, parent.id, delta)
    const movedParent = moved.nodes.find((node) => node.id === parent.id)!
    expect(movedParent.position).toEqual({
      x: parent.position.x + delta.x,
      y: parent.position.y + delta.y,
    })

    for (const child of nestedOf(moved, parent.id)) {
      expect(child.position).toEqual(relatives.get(child.id))
      expect(nodeAbsolutePosition(moved.nodes, child)).toEqual({
        x: (absBefore.get(child.id)?.x ?? 0) + delta.x,
        y: (absBefore.get(child.id)?.y ?? 0) + delta.y,
      })
    }
  })

  it('子节点 computedPosition 冻结后再 remount，10 个 LLM 会被夹到父盒左缘', () => {
    const graph = iterationWithChildren(10)
    const parent = firstIteration(graph)
    const llms = nestedOf(graph, parent.id).filter((node) => node.data.type === BlockEnum.LLM)
    expect(llms).toHaveLength(10)
    expect(llms.some((node) => node.position.x !== LEFT_PAD)).toBe(true)

    const origin = { ...parent.position }
    const moved = {
      x: parent.position.x + dragDeltaX(parent),
      y: parent.position.y,
    }
    const parentBox = boxOf(parent, { width: CONTAINER_WIDTH, height: CONTAINER_HEIGHT })

    const preserved = llms.map((child) =>
      remountChildRelative({
        childComputed: {
          x: moved.x + child.position.x,
          y: moved.y + child.position.y,
        },
        parentComputed: moved,
        child: boxOf(child, { width: NODE_WIDTH, height: NODE_HEIGHT }),
        parent: parentBox,
      }),
    )
    const collapsed = llms.map((child) =>
      remountChildRelative({
        childComputed: {
          x: origin.x + child.position.x,
          y: origin.y + child.position.y,
        },
        parentComputed: moved,
        child: boxOf(child, { width: NODE_WIDTH, height: NODE_HEIGHT }),
        parent: parentBox,
      }),
    )

    expect(preserved).toEqual(llms.map((child) => child.position))
    expect(collapsed).not.toEqual(preserved)
    expect(collapsed.every((position) => position.x === LEFT_PAD)).toBe(true)
  })
})
