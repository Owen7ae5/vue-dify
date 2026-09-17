import { describe, expect, it } from 'vitest'
import {
  addNodeAfter,
  canConnect,
  createStartGraph,
} from '@mg/worker-flow-core/domain/graph/index'
import {
  bindNodeRules,
  getDefaultNodeData,
  hasRegisteredType,
  isEndType,
  isStartType,
  opensConfigPanel,
  validateNodeData,
} from '@mg/worker-flow-core/domain/node-rules'
import { validateNode } from '@mg/worker-flow-core/domain/validation/index'
import type { NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  CommonNodeType,
  WorkflowGraph,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'

function stubRules(patch: Partial<NodeRules> = {}): NodeRules {
  return {
    getNodeKind: () => 'base',
    isContainerType: () => false,
    isAnchorType: () => false,
    isProtectedType: () => false,
    isStartType: () => false,
    isEndType: () => false,
    isEntryType: () => false,
    canBeConnectionSource: () => true,
    canBeConnectionTarget: () => true,
    getDefaultNodeData: (type) => ({ title: `fake-${type}`, desc: '', type }) as CommonNodeType,
    getSourceHandles: () => [{ id: 'source', label: '' }],
    getNodeOutputVars: () => [],
    getAvailableNextBlocks: (type) => (type === BlockEnum.Start ? [BlockEnum.LLM] : []),
    getAvailablePrevBlocks: () => [],
    getInsertableBlocks: () => [BlockEnum.LLM],
    getPaletteBlocks: () => [BlockEnum.Start, BlockEnum.LLM],
    validateNode: () => [],
    hasRegisteredType: () => true,
    ...patch,
  }
}

function node(id: string, type: BlockEnum): WorkflowNode {
  return {
    id,
    type: 'custom',
    position: { x: 0, y: 0 },
    data: { title: type, desc: '', type } as CommonNodeType,
  }
}

function pair(source: BlockEnum, target: BlockEnum): WorkflowGraph {
  return { nodes: [node('a', source), node('b', target)], edges: [] }
}

describe('domain/node-rules', () => {
  it('lets graph mutations run against a fake adapter without the catalog', () => {
    bindNodeRules(
      stubRules({
        isProtectedType: (type) => type === BlockEnum.Start,
      }),
    )

    const start = createStartGraph('start-1')
    expect(start.nodes[0]?.data.title).toBe('fake-start')

    const next = addNodeAfter(start, {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    })
    expect(next.nodeId).toBe('llm-1')
    expect(next.graph.nodes.map((item) => item.data.title)).toEqual(['fake-start', 'fake-llm'])
  })

  it('rejects disallowed types from the bound rules, not the catalog', () => {
    bindNodeRules(
      stubRules({
        getDefaultNodeData: (type): CommonNodeType =>
          ({ title: type, desc: '', type }) as CommonNodeType,
        getAvailableNextBlocks: () => [BlockEnum.LLM],
        getPaletteBlocks: (mode = AppMode.Workflow) =>
          mode === AppMode.Workflow ? [BlockEnum.LLM] : [],
      }),
    )

    expect(getDefaultNodeData(BlockEnum.Code).title).toBe(BlockEnum.Code)

    const blocked = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.End,
      sourceId: 'start-1',
      nodeId: 'end-1',
    })
    expect(blocked.nodeId).toBeNull()
  })

  it('lets canConnect ask the bound adapter which types may be endpoints', () => {
    bindNodeRules(
      stubRules({
        canBeConnectionSource: (type) => type !== BlockEnum.End,
        canBeConnectionTarget: (type) => type !== BlockEnum.Start,
      }),
    )

    expect(canConnect(pair(BlockEnum.LLM, BlockEnum.End), 'a', 'b')).toBe(true)
    expect(canConnect(pair(BlockEnum.End, BlockEnum.LLM), 'a', 'b')).toBe(false)
    expect(canConnect(pair(BlockEnum.LLM, BlockEnum.Start), 'a', 'b')).toBe(false)
  })

  it('lets validation ask the bound adapter which types are start or end', () => {
    bindNodeRules(
      stubRules({
        isStartType: (type) => type === BlockEnum.LLM,
        isEndType: (type) => type === BlockEnum.Code,
      }),
    )
    expect(isStartType(BlockEnum.LLM)).toBe(true)
    expect(isStartType(BlockEnum.Start)).toBe(false)
    expect(isEndType(BlockEnum.Code)).toBe(true)
    expect(isEndType(BlockEnum.End)).toBe(false)
  })

  it('lets domain validateNodeData read issues from the bound adapter', () => {
    bindNodeRules(
      stubRules({
        validateNode: () => [
          { level: 'warning', field: 'x', message: 'fake' },
          { level: 'error', message: 'bare' },
        ],
      }),
    )
    const data = { title: 'n', desc: '', type: BlockEnum.LLM }
    expect(validateNodeData(data)).toEqual([
      { level: 'warning', field: 'x', message: 'fake' },
      { level: 'error', message: 'bare' },
    ])
    expect(validateNode(data, 'n-1')).toEqual([
      { code: 'node-config', level: 'warning', nodeId: 'n-1', field: 'x', message: 'fake' },
      { code: 'node-config', level: 'error', nodeId: 'n-1', message: 'bare' },
    ])
  })

  it('lets dsl ask whether a type has a local implementation', () => {
    bindNodeRules(
      stubRules({
        hasRegisteredType: (type) => type === BlockEnum.LLM,
      }),
    )
    expect(hasRegisteredType(BlockEnum.LLM)).toBe(true)
    expect(hasRegisteredType('some-future-node')).toBe(false)
  })

  it('opens the config panel only for base and container kinds', () => {
    bindNodeRules(
      stubRules({
        getNodeKind: (type) => {
          if (type === BlockEnum.Iteration) return 'container'
          if (type === BlockEnum.Note) return 'note'
          if (type === BlockEnum.Unknown) return 'unknown'
          if (type === BlockEnum.LoopStart) return 'anchor'
          return 'base'
        },
      }),
    )
    expect(opensConfigPanel(BlockEnum.LLM)).toBe(true)
    expect(opensConfigPanel(BlockEnum.Iteration)).toBe(true)
    expect(opensConfigPanel(BlockEnum.Note)).toBe(false)
    expect(opensConfigPanel(BlockEnum.Unknown)).toBe(false)
    expect(opensConfigPanel(BlockEnum.LoopStart)).toBe(false)
  })

  it('可显式传入 rules，而不依赖当前全局 bind', () => {
    bindNodeRules(
      stubRules({
        getNodeKind: () => 'base',
      }),
    )

    const noteRules = stubRules({
      getNodeKind: (type) => (type === BlockEnum.Note ? 'note' : 'base'),
    })

    expect(opensConfigPanel(BlockEnum.Note)).toBe(true)
    expect(opensConfigPanel(BlockEnum.Note, noteRules)).toBe(false)
    expect(opensConfigPanel(BlockEnum.LLM, noteRules)).toBe(true)
  })
})
