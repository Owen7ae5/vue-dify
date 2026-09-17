import { describe, expect, it } from 'vitest'
import {
  createStartGraph,
  patchNodeData,
  removeNode,
  addNodeAfter,
} from '@mg/worker-flow-core/domain/graph'
import {
  createVariableResolver,
  parsePromptTokens,
  serializePromptTokens,
} from '@mg/worker-flow-core/domain/variable'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

describe('Prompt token', () => {
  it('把模板拆成 text / variable，并能往返', () => {
    const text = '你好 {{#start-1.query#}} 结束'
    const tokens = parsePromptTokens(text)
    expect(tokens).toEqual([
      { kind: 'text', text: '你好 ' },
      { kind: 'variable', nodeId: 'start-1', variable: 'query' },
      { kind: 'text', text: ' 结束' },
    ])
    expect(serializePromptTokens(tokens)).toBe(text)
  })
})

describe('VariableResolver', () => {
  it('按类型过滤上游变量', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const resolver = createVariableResolver()
    const all = resolver.resolve(graph, 'llm-1')
    expect(all.some((group) => group.vars.some((item) => item.variable === 'query'))).toBe(true)
    expect(resolver.resolveTyped(graph, 'llm-1', VarType.arrayObject)).toEqual([])
    expect(resolver.resolveTyped(graph, 'llm-1', VarType.string).length).toBeGreaterThan(0)
    expect(resolver.upstreamIds(graph, 'llm-1')).toEqual(['start-1'])
    expect(resolver.toReference('start-1', 'query')).toEqual({
      type: 'variable',
      nodeId: 'start-1',
      variable: 'query',
    })
  })

  it('删除上游后清掉下游模板与 selector', () => {
    const withLlm = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withEnd = addNodeAfter(withLlm, {
      type: BlockEnum.End,
      sourceId: 'llm-1',
      nodeId: 'end-1',
    }).graph
    const referenced = patchNodeData(withEnd, 'end-1', {
      desc: '见 {{#llm-1.text#}}',
      outputs: [{ variable: 'result', value_selector: ['llm-1', 'text'] }],
    })
    const next = removeNode(referenced, 'llm-1')
    const end = next.nodes.find((node) => node.id === 'end-1')
    expect(end?.data.desc).toBe('见 ')
    expect(end && 'outputs' in end.data ? end.data.outputs : null).toEqual([
      { variable: 'result', value_selector: [] },
    ])
  })
})
