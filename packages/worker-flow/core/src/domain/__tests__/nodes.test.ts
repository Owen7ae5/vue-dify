import { describe, expect, it } from 'vitest'
import {
  addNodeBefore,
  canAddPrevTo,
  createStartGraph,
  addNodeAfter,
} from '@mg/worker-flow-core/domain/graph'
import {
  getAvailableNextBlocks,
  getAvailablePrevBlocks,
  getNodeOutputVars,
} from '@mg/worker-flow-core/domain/node-rules'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('iteration 5 nodes', () => {
  it('adds knowledge retrieval after start', () => {
    const result = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.KnowledgeRetrieval,
      sourceId: 'start-1',
      nodeId: 'kr-1',
    })
    expect(result.nodeId).toBe('kr-1')
    const data = result.graph.nodes.at(-1)?.data
    expect(data && isNodeType(data, BlockEnum.KnowledgeRetrieval) && data.retrieval_mode).toBe(
      'multiple',
    )
  })

  it('keeps End in workflow and Answer in chatflow', () => {
    const start = createStartGraph('start-1')
    expect(
      addNodeAfter(start, { type: BlockEnum.Answer, sourceId: 'start-1', nodeId: 'ans-1' }).nodeId,
    ).toBeNull()
    expect(
      addNodeAfter(start, {
        type: BlockEnum.Answer,
        sourceId: 'start-1',
        nodeId: 'ans-1',
        mode: AppMode.AdvancedChat,
      }).nodeId,
    ).toBe('ans-1')
    expect(
      addNodeAfter(start, {
        type: BlockEnum.End,
        sourceId: 'start-1',
        nodeId: 'end-1',
        mode: AppMode.AdvancedChat,
      }).nodeId,
    ).toBeNull()
  })

  it('does not offer terminal nodes inside a container', () => {
    const inner = getAvailableNextBlocks(BlockEnum.LLM, {
      insideContainer: true,
      mode: AppMode.AdvancedChat,
    })
    expect(inner).not.toContain(BlockEnum.End)
    expect(inner).not.toContain(BlockEnum.Answer)
    expect(inner).toContain(BlockEnum.HumanInput)
    expect(inner).toContain(BlockEnum.Tool)
  })

  it('offers previous blocks only for nodes that can accept an incoming edge', () => {
    expect(getAvailablePrevBlocks(BlockEnum.Start)).toEqual([])
    expect(getAvailablePrevBlocks(BlockEnum.LoopStart)).toEqual([])
    expect(getAvailablePrevBlocks(BlockEnum.End)).toContain(BlockEnum.LLM)
    expect(getAvailablePrevBlocks(BlockEnum.End)).not.toContain(BlockEnum.End)
    expect(getAvailablePrevBlocks(BlockEnum.LLM)).toContain(BlockEnum.Code)
    expect(getAvailablePrevBlocks(BlockEnum.LoopEnd, { insideContainer: true })).toContain(
      BlockEnum.LLM,
    )
  })

  it('adds a predecessor to the left of an unconnected node', () => {
    const start = createStartGraph('start-1')
    const withEnd = addNodeAfter(start, {
      type: BlockEnum.End,
      sourceId: 'start-1',
      nodeId: 'end-1',
    }).graph
    const orphan = {
      ...withEnd,
      nodes: [
        ...withEnd.nodes,
        {
          id: 'llm-1',
          type: 'custom' as const,
          position: { x: 400, y: 80 },
          data: { type: BlockEnum.LLM, title: 'LLM', desc: '' },
        },
      ],
    }
    expect(canAddPrevTo(orphan, 'llm-1')).toBe(true)
    expect(canAddPrevTo(orphan, 'end-1')).toBe(false)
    const result = addNodeBefore(orphan, {
      type: BlockEnum.Code,
      targetId: 'llm-1',
      nodeId: 'code-1',
    })
    expect(result.nodeId).toBe('code-1')
    expect(
      result.graph.edges.some((edge) => edge.source === 'code-1' && edge.target === 'llm-1'),
    ).toBe(true)
    expect(result.graph.nodes.find((node) => node.id === 'code-1')!.position.x).toBeLessThan(400)
    expect(
      addNodeBefore(result.graph, { type: BlockEnum.Tool, targetId: 'llm-1', nodeId: 'tool-1' })
        .nodeId,
    ).toBeNull()
  })

  it('exposes extracted parameters as output vars', () => {
    const vars = getNodeOutputVars({
      title: '参数提取',
      desc: '',
      type: BlockEnum.ParameterExtractor,
      parameters: [{ name: 'city', type: 'string', description: '', required: true }],
    })
    expect(vars.map((item) => item.variable)).toEqual(['city', '__is_success', '__reason'])
  })
})
