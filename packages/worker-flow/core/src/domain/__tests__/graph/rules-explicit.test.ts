import { describe, expect, it } from 'vitest'
import {
  addFreeNode,
  connectNodes,
  createStartGraph,
  insertNode,
  promoteNodeType,
  removeNode,
} from '@mg/worker-flow-core/domain/graph'
import { createStubNodeRules, stubNode } from '@mg/worker-flow-core/test/fixtures/node-rules.stub'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('explicit NodeRules override global binding', () => {
  it('insertNode uses explicit rules to decide container expansion', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.LLM,
        order: 1,
        kind: 'container',
        meta: {
          title: 'LLM',
          description: '',
          color: '#333',
          group: 'logic',
        },
        rules: { inPalette: true },
      }),
    ])

    const graph = createStartGraph('start-1')
    const { graph: next, nodeId } = insertNode(
      graph,
      {
        at: 'on-pane',
        type: BlockEnum.LLM,
        position: { x: 300, y: 100 },
        nodeId: 'llm-1',
        startId: 'anchor-1',
        mode: AppMode.Workflow,
      },
      rules,
    )

    expect(nodeId).toBe('llm-1')
    const parent = next.nodes.find((node) => node.id === 'llm-1')
    const child = next.nodes.find((node) => node.parentNode === 'llm-1')
    expect(parent).toBeTruthy()
    expect(child).toBeTruthy()
    expect(next.nodes).toHaveLength(graph.nodes.length + 2)

    const withGlobal = insertNode(graph, {
      at: 'on-pane',
      type: BlockEnum.LLM,
      position: { x: 300, y: 100 },
      nodeId: 'llm-2',
      startId: 'anchor-2',
      mode: AppMode.Workflow,
    })

    expect(withGlobal.graph.nodes).toHaveLength(graph.nodes.length + 1)
  })

  it('removeNode uses explicit protected rules', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.Answer,
        order: 1,
        kind: 'base',
        meta: {
          title: 'Answer',
          description: '',
          color: '#333',
          group: 'default',
        },
        rules: { inPalette: true, protected: true },
      }),
    ])

    const graph = addFreeNode(
      createStartGraph('start-1'),
      {
        type: BlockEnum.Answer,
        position: { x: 300, y: 100 },
        nodeId: 'answer-1',
        mode: AppMode.Workflow,
      },
      rules,
    ).graph

    expect(removeNode(graph, 'answer-1', rules).nodes).toHaveLength(graph.nodes.length)
    expect(removeNode(graph, 'answer-1').nodes).toHaveLength(graph.nodes.length - 1)
  })

  it('connectNodes uses explicit source/target rules', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.End,
        order: 1,
        kind: 'base',
        meta: {
          title: 'End',
          description: '',
          color: '#f79009',
          group: 'default',
        },
        rules: { inPalette: true, noOutgoing: false },
      }),
      stubNode({
        type: BlockEnum.LLM,
        order: 2,
        kind: 'base',
        meta: {
          title: 'LLM',
          description: '',
          color: '#444',
          group: 'logic',
        },
        rules: { inPalette: true, noIncoming: false },
      }),
    ])

    let graph = addFreeNode(
      createStartGraph('start-1'),
      {
        type: BlockEnum.End,
        position: { x: 0, y: 0 },
        nodeId: 'end-1',
        mode: AppMode.Workflow,
      },
      rules,
    ).graph

    graph = addFreeNode(
      graph,
      {
        type: BlockEnum.LLM,
        position: { x: 300, y: 0 },
        nodeId: 'llm-1',
        mode: AppMode.Workflow,
      },
      rules,
    ).graph

    const withExplicit = connectNodes(graph, { source: 'end-1', target: 'llm-1' }, rules)
    expect(withExplicit.edges).toHaveLength(1)

    const withGlobal = connectNodes(graph, { source: 'end-1', target: 'llm-1' })
    expect(withGlobal.edges).toHaveLength(0)
  })

  it('promoteNodeType uses explicit default data', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.Answer,
        order: 1,
        kind: 'base',
        meta: {
          title: 'Answer',
          description: '',
          color: '#333',
          group: 'default',
        },
        rules: { inPalette: true },
      }),
      stubNode({
        type: BlockEnum.Code,
        order: 2,
        kind: 'base',
        meta: {
          title: 'Explicit Code',
          description: '',
          color: '#444',
          group: 'logic',
        },
        rules: { inPalette: true },
        defaults: () => ({ code: 'explicit-body' }),
      }),
    ])

    const graph = addFreeNode(
      createStartGraph('start-1'),
      {
        type: BlockEnum.Answer,
        position: { x: 0, y: 0 },
        nodeId: 'answer-1',
        mode: AppMode.Workflow,
      },
      rules,
    ).graph

    const promoted = promoteNodeType(graph, 'answer-1', BlockEnum.Code, {}, rules)
    const node = promoted.nodes.find((item) => item.id === 'answer-1')
    expect(node?.data.title).toBe('Explicit Code')
    expect((node?.data as { code?: string }).code).toBe('explicit-body')

    const withGlobal = promoteNodeType(graph, 'answer-1', BlockEnum.Code, {})
    const globalNode = withGlobal.nodes.find((item) => item.id === 'answer-1')
    expect((globalNode?.data as { code?: string }).code).not.toBe('explicit-body')
  })
})
