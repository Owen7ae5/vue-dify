import { describe, expect, it } from 'vitest'
import { NODE_HEIGHT, NODE_WIDTH, CUSTOM_NODE } from '@mg/worker-flow-core/constants/workflow'
import {
  canConnect,
  cloneGraph,
  connectNodes,
  createGraphCloner,
  createStartGraph,
  duplicateNode,
  geometryChanged,
  contentsChanged,
  indexChildrenByParent,
  indexIncomingTargets,
  insertNode,
  insertNodeOnEdge,
  markEdgeSelected,
  markSelected,
  pasteNode,
  patchNodeData,
  removeEdge,
  removeNode,
  withNodeSize,
  wouldCreateCycle,
  addNodeAfter,
} from '@mg/worker-flow-core/domain/graph'
import { getUpstreamVars } from '@mg/worker-flow-core/domain/variable'
import {
  nodeOccupiedHeight,
  nodeOccupiedWidth,
  sourceHandleOffsetY,
  TITLE_HANDLE_OFFSET,
} from '@mg/worker-flow-core/domain/canvas/layout'
import { getDefaultNodeData } from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph } from '@mg/worker-flow-core/types/workflow'

function startGraph(): WorkflowGraph {
  return createStartGraph('start-1')
}

describe('domain/graph', () => {
  it('clones a graph without sharing nested data', () => {
    const graph = startGraph()
    const cloned = cloneGraph(graph)
    cloned.nodes[0]!.position.x = 99
    cloned.nodes[0]!.data.title = '拷贝'
    expect(graph.nodes[0]?.position.x).not.toBe(99)
    expect(graph.nodes[0]?.data.title).toBe('开始')
    expect(cloned.nodes[0]?.data.title).toBe('拷贝')
  })

  it('drops vue-flow runtime fields when cloning a live node', () => {
    const graph = startGraph()
    const live = {
      ...graph.nodes[0]!,
      events: { click: () => undefined },
      computedPosition: { x: 1, y: 2, z: 0 },
    }
    const cloned = cloneGraph({ nodes: [live], edges: [] })
    expect(cloned.nodes[0]?.data.title).toBe('开始')
    expect(cloned.nodes[0]).not.toHaveProperty('events')
    expect(cloned.nodes[0]).not.toHaveProperty('computedPosition')
  })

  it('delta-clones a graph reusing frozen nodes and edges from the previous record', () => {
    const cloner = createGraphCloner()
    const graph = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const first = cloner.cloneDelta(graph, null)
    const next = patchNodeData(graph, 'llm-1', { title: '改写' })
    const second = cloner.cloneDelta(next, first)

    expect(second.nodes.find((node) => node.id === 'start-1')).toBe(
      first.nodes.find((node) => node.id === 'start-1'),
    )
    expect(second.edges[0]).toBe(first.edges[0])
    const llm = second.nodes.find((node) => node.id === 'llm-1')
    expect(llm).not.toBe(first.nodes.find((node) => node.id === 'llm-1'))
    expect(llm?.data.title).toBe('改写')
    expect(first.nodes.find((node) => node.id === 'llm-1')?.data.title).toBe(
      graph.nodes.find((node) => node.id === 'llm-1')?.data.title,
    )
  })

  it('keeps frozen nodes detached from later in-place data replacement', () => {
    const cloner = createGraphCloner()
    const graph = startGraph()
    const first = cloner.cloneDelta(graph, null)
    // mutateNodeInPlace 语义：整体替换 data 对象而非就地改字段
    const live = graph.nodes[0]!
    live.data = { ...live.data, title: '就地改写' }
    const second = cloner.cloneDelta(graph, first)

    expect(first.nodes[0]?.data.title).toBe('开始')
    expect(second.nodes[0]?.data.title).toBe('就地改写')
    expect(second.nodes[0]).not.toBe(first.nodes[0])
  })

  it('reuses the same frozen node through a chain of deltas', () => {
    const cloner = createGraphCloner()
    let graph = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const seed = cloner.cloneDelta(graph, null)
    let record = seed
    for (const title of ['一', '二', '三']) {
      graph = patchNodeData(graph, 'llm-1', { title })
      record = cloner.cloneDelta(graph, record)
    }
    expect(record.nodes.find((node) => node.id === 'start-1')).toBe(
      seed.nodes.find((node) => node.id === 'start-1'),
    )
    expect(record.nodes.find((node) => node.id === 'llm-1')?.data.title).toBe('三')
  })

  it('creates a singleton start node', () => {
    const graph = startGraph()
    expect(graph.nodes).toHaveLength(1)
    expect(graph.nodes[0]?.data.type).toBe(BlockEnum.Start)
    expect(graph.edges).toHaveLength(0)
  })

  it('places another node from the same source without overlapping', () => {
    const first = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const second = addNodeAfter(first, {
      type: BlockEnum.Code,
      sourceId: 'start-1',
      nodeId: 'code-1',
    }).graph
    const llm = second.nodes.find((node) => node.id === 'llm-1')
    const code = second.nodes.find((node) => node.id === 'code-1')
    const overlap =
      (llm?.position.x ?? 0) < (code?.position.x ?? 0) + 240 &&
      (code?.position.x ?? 0) < (llm?.position.x ?? 0) + 240 &&
      (llm?.position.y ?? 0) < (code?.position.y ?? 0) + 90 &&
      (code?.position.y ?? 0) < (llm?.position.y ?? 0) + 90

    expect(code?.position.x).toBe((first.nodes[0]?.position.x ?? 0) + 240 + 60)
    expect(code?.position.y).toBe((llm?.position.y ?? 0) + 90 + 39)
    expect(overlap).toBe(false)
  })

  it('never places a later node above the source', () => {
    let graph = startGraph()
    const startY = graph.nodes[0]!.position.y
    for (const [type, id] of [
      [BlockEnum.LLM, 'llm-1'],
      [BlockEnum.Code, 'code-1'],
      [BlockEnum.HttpRequest, 'http-1'],
    ] as const) {
      graph = addNodeAfter(graph, {
        type,
        sourceId: 'start-1',
        nodeId: id,
      }).graph
    }
    const added = graph.nodes.filter((node) => node.id !== 'start-1')
    expect(added.every((node) => node.position.y >= startY)).toBe(true)
  })

  it('inserts after, before, or on an edge through one placement', () => {
    const after = insertNode(startGraph(), {
      at: 'after',
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    })
    const withEnd = insertNode(after.graph, {
      at: 'after',
      type: BlockEnum.End,
      sourceId: 'llm-1',
      nodeId: 'end-1',
    }).graph
    const before = insertNode(
      {
        ...after.graph,
        nodes: [
          ...after.graph.nodes,
          {
            id: 'orphan',
            type: CUSTOM_NODE,
            position: { x: 400, y: 80 },
            data: { type: BlockEnum.Code, title: '代码', desc: '' },
          },
        ],
      },
      {
        at: 'before',
        type: BlockEnum.HttpRequest,
        targetId: 'orphan',
        nodeId: 'http-1',
      },
    )
    const onEdge = insertNode(withEnd, {
      at: 'on-edge',
      type: BlockEnum.Code,
      edgeId: 'start-1-source-llm-1-target',
      nodeId: 'code-1',
    })

    expect(after.nodeId).toBe('llm-1')
    expect(before.nodeId).toBe('http-1')
    expect(
      before.graph.edges.some((edge) => edge.source === 'http-1' && edge.target === 'orphan'),
    ).toBe(true)
    expect(onEdge.nodeId).toBe('code-1')
    expect(onEdge.graph.edges.map((edge) => `${edge.source}->${edge.target}`).sort()).toEqual([
      'code-1->llm-1',
      'llm-1->end-1',
      'start-1->code-1',
    ])
  })

  it('inserts on the pane or replaces a node through one placement', () => {
    const onPane = insertNode(startGraph(), {
      at: 'on-pane',
      type: BlockEnum.LLM,
      position: { x: 320, y: 180 },
      nodeId: 'llm-1',
    })
    expect(onPane.nodeId).toBe('llm-1')
    expect(onPane.graph.edges).toHaveLength(0)
    expect(onPane.graph.nodes.at(-1)?.position).toEqual({ x: 320, y: 180 })

    const replaced = insertNode(onPane.graph, {
      at: 'replace',
      type: BlockEnum.Code,
      nodeId: 'llm-1',
    })
    expect(replaced.nodeId).toBe('llm-1')
    expect(replaced.graph.nodes.find((node) => node.id === 'llm-1')?.data.type).toBe(BlockEnum.Code)
  })

  it('adds llm after start and keeps start selected flags untouched in data', () => {
    const added = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    })

    expect(added.nodeId).toBe('llm-1')
    expect(added.graph.nodes).toHaveLength(2)
    expect(added.graph.edges[0]?.id).toBe('start-1-source-llm-1-target')
    expect(added.graph.nodes[0]?.data.selected).toBeUndefined()
  })

  it('rejects connecting into start or out of end', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withEnd = addNodeAfter(withLlm, {
      type: BlockEnum.End,
      sourceId: 'llm-1',
      nodeId: 'end-1',
    }).graph

    expect(connectNodes(withEnd, { source: 'llm-1', target: 'start-1' }).edges).toHaveLength(2)
    expect(connectNodes(withEnd, { source: 'end-1', target: 'llm-1' }).edges).toHaveLength(2)
  })

  it('does not remove the start node', () => {
    const graph = startGraph()
    expect(removeNode(graph, 'start-1').nodes).toHaveLength(1)
  })

  it('removes a non-start node and its edges', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const next = removeNode(withLlm, 'llm-1')
    expect(next.nodes).toHaveLength(1)
    expect(next.edges).toHaveLength(0)
  })

  it('removes an edge without touching nodes', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const edge = withLlm.edges[0]!
    const next = removeEdge(withLlm, edge.id)
    expect(next.nodes).toHaveLength(withLlm.nodes.length)
    expect(next.edges).toHaveLength(0)
    expect(removeEdge(withLlm, 'missing')).toBe(withLlm)
  })

  it('marks vue-flow selected without writing data.selected', () => {
    const graph = startGraph()
    const selected = markSelected(graph, 'start-1')
    expect(selected.nodes[0]?.selected).toBe(true)
    expect(selected.nodes[0]?.data.selected).toBeUndefined()
    expect(markSelected(selected, 'start-1')).toBe(selected)
  })

  it('marks an edge selected without clearing node.selected', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const edgeId = withLlm.edges[0]!.id
    const edged = markEdgeSelected(markSelected(withLlm, 'llm-1'), edgeId)
    expect(edged.nodes.find((node) => node.id === 'llm-1')?.selected).toBe(true)
    expect(edged.edges.find((edge) => edge.id === edgeId)?.selected).toBe(true)
    expect(markEdgeSelected(edged, edgeId)).toBe(edged)
  })

  it('clears edge selection when marking a node', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const edgeId = withLlm.edges[0]!.id
    const edged = markEdgeSelected(withLlm, edgeId)
    const noded = markSelected(edged, 'llm-1')
    expect(noded.nodes.find((node) => node.id === 'llm-1')?.selected).toBe(true)
    expect(noded.edges.every((edge) => !edge.selected)).toBe(true)
  })

  it('patches node data immutably', () => {
    const graph = startGraph()
    const next = patchNodeData(graph, 'start-1', { title: '入口' })
    expect(next.nodes[0]?.data.title).toBe('入口')
    expect(graph.nodes[0]?.data.title).toBe('开始')
  })

  it('returns the same graph when the data patch is a no-op', () => {
    const graph = startGraph()
    expect(patchNodeData(graph, 'start-1', { title: graph.nodes[0]!.data.title })).toBe(graph)
  })

  it('detects geometry changes and ignores identical sizes', () => {
    const graph = startGraph()
    const moved = {
      ...graph,
      nodes: [{ ...graph.nodes[0]!, position: { x: 10, y: 20 } }],
    }
    const sized = withNodeSize(graph.nodes[0]!, 320, 140)
    expect(geometryChanged(graph, graph)).toBe(false)
    expect(geometryChanged(graph, moved)).toBe(true)
    expect(contentsChanged(graph, moved)).toBe(true)
    expect(contentsChanged(graph, patchNodeData(graph, 'start-1', { title: '入口' }))).toBe(true)
    expect(sized).not.toBe(graph.nodes[0])
    expect(sized.width).toBe(320)
    expect(sized.style?.width).toBe('320px')
    expect(withNodeSize(sized, 320, 140)).toBe(sized)
  })

  it('does not treat key-order-only data reshuffles as content changes', () => {
    const graph = startGraph()
    const node = graph.nodes[0]!
    const reshuffled = Object.fromEntries(Object.entries(node.data).reverse()) as typeof node.data
    expect(JSON.stringify(node.data) === JSON.stringify(reshuffled)).toBe(false)
    expect(contentsChanged(graph, { ...graph, nodes: [{ ...node, data: reshuffled }] })).toBe(false)
  })

  it('does not treat a deep clone with identical values as a content change', () => {
    const graph = startGraph()
    expect(contentsChanged(graph, cloneGraph(graph))).toBe(false)
  })

  it('indexes incoming targets and container children in one pass', () => {
    const graph = addNodeAfter(startGraph(), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    expect([...indexIncomingTargets(graph.edges)]).toEqual(['iter-1'])
    const children = indexChildrenByParent(graph.nodes)
    expect(children.get('iter-1')?.map((node) => node.id)).toEqual(['iter-start-1'])
    expect([...children.values()].reduce((count, list) => count + list.length, 0)).toBe(
      graph.nodes.filter((node) => node.parentNode).length,
    )
  })

  it('collects upstream vars for the end node', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withEnd = addNodeAfter(withLlm, {
      type: BlockEnum.End,
      sourceId: 'llm-1',
      nodeId: 'end-1',
    }).graph

    const vars = getUpstreamVars(withEnd, 'end-1')
    expect(vars.map((item) => item.nodeId)).toEqual(['llm-1', 'start-1'])
    expect(vars[0]?.vars.some((item) => item.variable === 'text')).toBe(true)
  })

  it('ignores unknown source when adding a node', () => {
    const result = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'missing',
      nodeId: 'llm-1',
    })
    expect(result.nodeId).toBeNull()
    expect(result.graph.nodes).toHaveLength(1)
  })

  it('keeps custom node type for vue-flow / dsl compatibility', () => {
    expect(startGraph().nodes[0]?.type).toBe(CUSTOM_NODE)
  })

  it('shifts downstream nodes so an inserted node does not overlap', () => {
    const withEnd = addNodeAfter(startGraph(), {
      type: BlockEnum.End,
      sourceId: 'start-1',
      nodeId: 'end-1',
    }).graph
    const start = withEnd.nodes.find((node) => node.id === 'start-1')
    const endBefore = withEnd.nodes.find((node) => node.id === 'end-1')
    const inserted = insertNodeOnEdge(withEnd, {
      type: BlockEnum.LLM,
      edgeId: 'start-1-source-end-1-target',
      nodeId: 'llm-1',
    })
    const llm = inserted.graph.nodes.find((node) => node.id === 'llm-1')
    const endAfter = inserted.graph.nodes.find((node) => node.id === 'end-1')

    expect(llm?.position.x).toBe((start?.position.x ?? 0) + 240 + 60)
    expect(endAfter?.position.x).toBeGreaterThanOrEqual((llm?.position.x ?? 0) + 240 + 60)
    expect(endAfter?.position.x).toBeGreaterThan(endBefore?.position.x ?? 0)
  })

  it('shifts the rest of a chain when inserting in the middle', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withEnd = addNodeAfter(withLlm, {
      type: BlockEnum.End,
      sourceId: 'llm-1',
      nodeId: 'end-1',
    }).graph
    const llmBefore = withEnd.nodes.find((node) => node.id === 'llm-1')
    const endBefore = withEnd.nodes.find((node) => node.id === 'end-1')
    const inserted = insertNodeOnEdge(withEnd, {
      type: BlockEnum.Code,
      edgeId: 'start-1-source-llm-1-target',
      nodeId: 'code-1',
    })
    const code = inserted.graph.nodes.find((node) => node.id === 'code-1')
    const llmAfter = inserted.graph.nodes.find((node) => node.id === 'llm-1')
    const endAfter = inserted.graph.nodes.find((node) => node.id === 'end-1')
    const shift = (llmAfter?.position.x ?? 0) - (llmBefore?.position.x ?? 0)

    expect(code?.position.x).toBe(llmBefore?.position.x)
    expect(shift).toBe(240 + 60)
    expect(endAfter?.position.x).toBe((endBefore?.position.x ?? 0) + shift)
  })

  it('inserts a node on an edge and rewires both sides', () => {
    const withEnd = addNodeAfter(startGraph(), {
      type: BlockEnum.End,
      sourceId: 'start-1',
      nodeId: 'end-1',
    }).graph
    const inserted = insertNodeOnEdge(withEnd, {
      type: BlockEnum.LLM,
      edgeId: 'start-1-source-end-1-target',
      nodeId: 'llm-1',
    })

    expect(inserted.nodeId).toBe('llm-1')
    expect(inserted.graph.nodes).toHaveLength(3)
    expect(inserted.graph.edges).toHaveLength(2)
    expect(inserted.graph.edges.map((edge) => edge.id).sort()).toEqual([
      'llm-1-source-end-1-target',
      'start-1-source-llm-1-target',
    ])
  })

  it('does not insert an end node onto an edge', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const result = insertNodeOnEdge(withLlm, {
      type: BlockEnum.End,
      edgeId: 'start-1-source-llm-1-target',
      nodeId: 'end-1',
    })
    expect(result.nodeId).toBeNull()
    expect(result.graph.nodes).toHaveLength(2)
  })

  it('duplicates a non-start node without edges', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const result = duplicateNode(withLlm, 'llm-1', 'llm-2')
    const source = result.graph.nodes.find((node) => node.id === 'llm-1')
    const copy = result.graph.nodes.find((node) => node.id === 'llm-2')
    expect(result.nodeId).toBe('llm-2')
    expect(result.graph.nodes).toHaveLength(3)
    expect(result.graph.edges).toHaveLength(1)
    expect(copy?.position.x).toBeGreaterThanOrEqual((source?.position.x ?? 0) + 240)
    expect(
      (copy?.position.x ?? 0) < (source?.position.x ?? 0) + 240 &&
        (source?.position.x ?? 0) < (copy?.position.x ?? 0) + 240 &&
        (copy?.position.y ?? 0) < (source?.position.y ?? 0) + 90 &&
        (source?.position.y ?? 0) < (copy?.position.y ?? 0) + 90,
    ).toBe(false)
  })

  it('rejects cyclic connections', () => {
    const withLlm = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    expect(wouldCreateCycle(withLlm, 'llm-1', 'start-1')).toBe(true)
    expect(canConnect(withLlm, 'llm-1', 'start-1')).toBe(false)
    expect(connectNodes(withLlm, { source: 'llm-1', target: 'start-1' }).edges).toHaveLength(1)
  })

  it('uses if-else case handles instead of source', () => {
    const withIf = addNodeAfter(startGraph(), {
      type: BlockEnum.IfElse,
      sourceId: 'start-1',
      nodeId: 'if-1',
    }).graph
    const next = addNodeAfter(withIf, {
      type: BlockEnum.LLM,
      sourceId: 'if-1',
      sourceHandle: 'false',
      nodeId: 'llm-else',
    })
    expect(next.graph.edges.at(-1)?.sourceHandle).toBe('false')
    expect(next.graph.nodes.at(-1)?.position.y).toBeGreaterThan(withIf.nodes[1]!.position.y)
  })

  it('aligns branch successors to the handle instead of dropping a full node row', () => {
    const withIf = addNodeAfter(startGraph(), {
      type: BlockEnum.IfElse,
      sourceId: 'start-1',
      nodeId: 'if-1',
    }).graph
    const ifNode = withIf.nodes.find((node) => node.id === 'if-1')!
    const fromIf = addNodeAfter(withIf, {
      type: BlockEnum.LLM,
      sourceId: 'if-1',
      sourceHandle: 'true',
      nodeId: 'llm-if',
    }).graph.nodes.find((node) => node.id === 'llm-if')
    const fromElse = addNodeAfter(withIf, {
      type: BlockEnum.LLM,
      sourceId: 'if-1',
      sourceHandle: 'false',
      nodeId: 'llm-else',
    }).graph.nodes.find((node) => node.id === 'llm-else')

    expect(fromIf?.position.y).toBe(
      ifNode.position.y + sourceHandleOffsetY(ifNode, 'true') - TITLE_HANDLE_OFFSET,
    )
    expect(fromElse?.position.y).toBe(
      ifNode.position.y + sourceHandleOffsetY(ifNode, 'false') - TITLE_HANDLE_OFFSET,
    )
    expect(fromElse?.position.y).toBeGreaterThan(fromIf?.position.y ?? 0)
    expect((fromElse?.position.y ?? 0) - (fromIf?.position.y ?? 0)).toBeLessThan(90)
  })

  it('does not treat the DSL 244 wrapper width as the occupied size of regular nodes', () => {
    expect(
      nodeOccupiedWidth({
        id: 'end-1',
        type: CUSTOM_NODE,
        position: { x: 0, y: 0 },
        width: 244,
        data: getDefaultNodeData(BlockEnum.End),
      }),
    ).toBe(NODE_WIDTH)
  })

  it('does not treat leftover container size as the occupied size of unknown nodes', () => {
    const unknown = {
      id: 'future-1',
      type: CUSTOM_NODE,
      position: { x: 0, y: 0 },
      width: 520,
      height: 228,
      data: getDefaultNodeData(BlockEnum.Unknown),
    }
    expect(nodeOccupiedWidth(unknown)).toBe(NODE_WIDTH)
    expect(nodeOccupiedHeight(unknown)).toBe(NODE_HEIGHT)
  })

  it('does not treat the default 90px height as the occupied size of branch nodes', () => {
    const height = nodeOccupiedHeight({
      id: 'if-1',
      type: CUSTOM_NODE,
      position: { x: 0, y: 0 },
      height: 90,
      data: getDefaultNodeData(BlockEnum.IfElse),
    })
    expect(height).toBeGreaterThan(90)
  })

  it('pastes from clipboard without requiring the source on canvas', () => {
    const source = addNodeAfter(startGraph(), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph.nodes[1]!
    expect(source).toBeTruthy()
    const result = pasteNode(startGraph(), source, 'llm-copy')
    expect(result.nodeId).toBe('llm-copy')
    expect(result.graph.nodes).toHaveLength(2)
  })
})
