import { beforeEach, describe, expect, it } from 'vitest'
import { bindNodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { parseDsl } from '@mg/worker-flow-dsl'
import { validateGraphStructure, validateNode } from '@mg/worker-flow-core/domain/validation'
import {
  createVariableResolver,
  getAvailableVariables,
  indexAvailableVariables,
} from '@mg/worker-flow-core/domain/variable'
import { createStubNodeRules, stubNode } from '@mg/worker-flow-core/test/fixtures/node-rules.stub'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph } from '@mg/worker-flow-core/types/workflow'

beforeEach(() => {
  bindNodeRules(createStubNodeRules([]))
})

function makeGraph(): WorkflowGraph {
  return {
    nodes: [
      {
        id: 'start-1',
        type: 'custom',
        position: { x: 0, y: 0 },
        width: 100,
        height: 40,
        data: {
          type: BlockEnum.Start,
          title: 'Start',
          desc: '',
          selected: false,
        },
      },
      {
        id: 'llm-1',
        type: 'custom',
        position: { x: 200, y: 0 },
        width: 100,
        height: 40,
        data: {
          type: BlockEnum.LLM,
          title: 'LLM',
          desc: '',
          selected: false,
        },
      },
      {
        id: 'answer-1',
        type: 'custom',
        position: { x: 400, y: 0 },
        width: 100,
        height: 40,
        data: {
          type: BlockEnum.Answer,
          title: 'Answer',
          desc: '',
          selected: false,
        },
      },
    ],
    edges: [
      {
        id: 'e1',
        type: 'custom',
        source: 'start-1',
        target: 'llm-1',
        sourceHandle: 'source',
        targetHandle: 'target',
        data: {
          sourceType: BlockEnum.Start,
          targetType: BlockEnum.LLM,
          isInIteration: false,
          isInLoop: false,
        },
      },
      {
        id: 'e2',
        type: 'custom',
        source: 'llm-1',
        target: 'answer-1',
        sourceHandle: 'source',
        targetHandle: 'target',
        data: {
          sourceType: BlockEnum.LLM,
          targetType: BlockEnum.Answer,
          isInIteration: false,
          isInLoop: false,
        },
      },
    ],
    viewport: { x: 0, y: 0, zoom: 1 },
  }
}

describe('explicit NodeRules in validation, variables and DSL', () => {
  it('validateGraphStructure uses explicit rules for entry/end classification', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.Start,
        order: 1,
        kind: 'base',
        meta: { title: 'Start', description: '', color: '#333', group: 'trigger' },
        rules: { isStart: true, isEntry: true, nextable: true, inPalette: true },
      }),
      stubNode({
        type: BlockEnum.LLM,
        order: 2,
        kind: 'base',
        meta: { title: 'LLM', description: '', color: '#444', group: 'logic' },
        rules: { isEnd: true, inPalette: true, nextable: true },
        outputVars: () => [{ variable: 'text', type: VarType.string }],
      }),
    ])

    const graph = makeGraph()
    const explicit = validateGraphStructure(graph, rules)
    expect(explicit.find((issue) => issue.code === 'missing-start')).toBeUndefined()
    expect(explicit.find((issue) => issue.code === 'end-unreachable')).toBeUndefined()

    const fallback = validateGraphStructure(graph)
    expect(fallback.find((issue) => issue.code === 'missing-start')).toBeTruthy()
  })

  it('validateNode uses explicit rules for node validation', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.Answer,
        order: 1,
        kind: 'base',
        meta: { title: 'Answer', description: '', color: '#333', group: 'output' },
        rules: { inPalette: true, isEnd: true, noOutgoing: true },
        validate: () => [{ level: 'error', field: 'answer', message: '显式校验失败' }],
      }),
    ])

    const data = {
      type: BlockEnum.Answer,
      title: 'Answer',
      desc: '',
      selected: false,
    } as const

    const explicit = validateNode(data, 'answer-1', rules)
    expect(explicit).toHaveLength(1)
    expect(explicit[0]!.message).toBe('显式校验失败')
    expect(validateNode(data, 'answer-1')).toHaveLength(0)
  })

  it('getAvailableVariables uses explicit rules for output variables', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.LLM,
        order: 1,
        kind: 'base',
        meta: { title: 'LLM', description: '', color: '#444', group: 'logic' },
        rules: { inPalette: true, nextable: true },
        outputVars: () => [{ variable: 'explicit_text', type: VarType.string }],
      }),
    ])

    const graph = makeGraph()
    const explicit = getAvailableVariables(graph, 'answer-1', rules)
    const llmGroup = explicit.find((group) => group.nodeId === 'llm-1')
    expect(llmGroup?.vars.some((v) => v.variable === 'explicit_text')).toBe(true)
    expect(indexAvailableVariables(graph, ['answer-1'], rules).get('answer-1')).toEqual(explicit)

    const fallback = getAvailableVariables(graph, 'answer-1')
    const fallbackGroup = fallback.find((group) => group.nodeId === 'llm-1')
    expect(fallbackGroup?.vars.some((v) => v.variable === 'explicit_text')).toBe(false)
  })

  it('parseDsl uses explicit rules for type registration and container membership', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.LLM,
        order: 1,
        kind: 'container',
        meta: { title: 'LLM', description: '', color: '#444', group: 'logic' },
        rules: { inPalette: true },
      }),
      stubNode({
        type: BlockEnum.Answer,
        order: 2,
        kind: 'base',
        meta: { title: 'Answer', description: '', color: '#333', group: 'output' },
        rules: { inPalette: true, isEnd: true },
      }),
    ])

    const yaml = `workflow:
  graph:
    nodes:
      - id: llm-1
        type: custom-node
        data:
          type: llm
          title: LLM
        position:
          x: 0
          y: 0
      - id: answer-1
        type: custom-node
        data:
          type: answer
          title: Answer
        position:
          x: 0
          y: 0
        parentId: llm-1
    edges: []
`

    const explicit = parseDsl(yaml, rules)
    const parent = explicit.nodes.find((node) => node.id === 'llm-1')
    const child = explicit.nodes.find((node) => node.id === 'answer-1')
    expect(parent?.data.type).toBe(BlockEnum.LLM)
    expect(child?.data.isInIteration).toBe(true)

    const fallback = parseDsl(yaml)
    const fallbackParent = fallback.nodes.find((node) => node.id === 'llm-1')
    const fallbackChild = fallback.nodes.find((node) => node.id === 'answer-1')
    expect(fallbackParent?.data.type).toBe(BlockEnum.Unknown)
    expect(fallbackChild?.data.isInIteration ?? false).toBe(false)
  })

  it('createVariableResolver uses explicit rules for output variables', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.LLM,
        order: 1,
        kind: 'base',
        meta: { title: 'LLM', description: '', color: '#444', group: 'logic' },
        rules: { inPalette: true, nextable: true },
        outputVars: () => [{ variable: 'resolver_text', type: VarType.string }],
      }),
    ])

    const graph = makeGraph()
    const resolver = createVariableResolver(rules)
    const explicit = resolver.resolve(graph, 'answer-1')
    const llmGroup = explicit.find((group) => group.nodeId === 'llm-1')
    expect(llmGroup?.vars.some((v) => v.variable === 'resolver_text')).toBe(true)

    const fallbackResolver = createVariableResolver()
    const fallback = fallbackResolver.resolve(graph, 'answer-1')
    expect(
      fallback
        .find((group) => group.nodeId === 'llm-1')
        ?.vars.some((v) => v.variable === 'resolver_text'),
    ).toBe(false)
  })
})
