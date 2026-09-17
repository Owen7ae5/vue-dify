import { describe, expect, it } from 'vitest'
import {
  addNodeAfter,
  canConnect,
  createStartGraph,
  patchNodeData,
  addFreeNode,
} from '@mg/worker-flow-core/domain/graph'
import { ISSUE_CODES, validateGraph, validateNode } from '@mg/worker-flow-core/domain/validation'
import { getDefaultNodeData } from '@mg/worker-flow-core/domain/node-rules'
import { canConnect as canConnectEdge } from '@mg/worker-flow-core/domain/graph/index'
import { BlockEnum, PromptRole } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import { createEdgeId } from '@mg/worker-flow-core/utils/id'

function codes(graph: WorkflowGraph) {
  return validateGraph(graph).issues.map((issue) => issue.code)
}

function of(graph: WorkflowGraph, code: (typeof ISSUE_CODES)[number]) {
  return validateGraph(graph).issues.filter((issue) => issue.code === code)
}

function startLlmEnd(): WorkflowGraph {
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
  const withModel = patchNodeData(withEnd, 'llm-1', {
    model: { provider: 'openai', name: 'gpt-4', mode: 'chat' },
  })
  return patchNodeData(withModel, 'end-1', {
    outputs: [{ variable: 'result', value_selector: ['llm-1', 'text'] }],
  })
}

function extraEdge(graph: WorkflowGraph, source: string, target: string): WorkflowGraph {
  const template = graph.edges[0]
  if (!template) return graph
  return {
    ...graph,
    edges: [
      ...graph.edges,
      {
        ...template,
        id: createEdgeId(source, 'source', target, 'target'),
        source,
        target,
        sourceHandle: 'source',
        targetHandle: 'target',
      },
    ],
  }
}

describe('validateGraph 图级规则', () => {
  it('空图报缺少开始节点，且不抛错', () => {
    const result = validateGraph({ nodes: [], edges: [] })
    expect(result.issues).toEqual([
      expect.objectContaining({ code: 'missing-start', level: 'error', nodeId: null }),
    ])
    expect(result.errors).toBe(1)
    expect(result.warnings).toBe(0)
  })

  it('单 Start 图缺少可达的结束节点', () => {
    const graph = createStartGraph('start-1')
    expect(codes(graph)).toEqual(['end-unreachable'])
    expect(of(graph, 'missing-start')).toEqual([])
    expect(of(graph, 'end-unreachable')[0]).toMatchObject({ level: 'error', nodeId: null })
  })

  it('开始 → LLM → 结束 没有 issue', () => {
    const result = validateGraph(startLlmEnd())
    expect(result.issues).toEqual([])
    expect(result.errors).toBe(0)
    expect(result.warnings).toBe(0)
  })

  it('仅 Trigger 无 Start 也算有入口', () => {
    const graph: WorkflowGraph = {
      nodes: [
        {
          id: 'hook-1',
          type: 'custom',
          position: { x: 80, y: 282 },
          data: getDefaultNodeData(BlockEnum.TriggerWebhook),
        },
        {
          id: 'end-1',
          type: 'custom',
          position: { x: 400, y: 282 },
          data: {
            ...getDefaultNodeData(BlockEnum.End),
            outputs: [{ variable: 'ok', value_selector: ['hook-1', 'body'] }],
          },
        },
      ],
      edges: [
        {
          id: 'e1',
          type: 'custom',
          source: 'hook-1',
          target: 'end-1',
          sourceHandle: 'source',
          targetHandle: 'target',
          data: {
            sourceType: BlockEnum.TriggerWebhook,
            targetType: BlockEnum.End,
            isInIteration: false,
            isInLoop: false,
          },
        },
      ],
    }
    expect(of(graph, 'missing-start')).toEqual([])
    expect(of(graph, 'isolated-node')).toEqual([])
  })

  it('Start 与 StartPlaceholder 同时存在非法', () => {
    const first = createStartGraph('start-1')
    const start = first.nodes[0]
    expect(start).toBeTruthy()
    const graph: WorkflowGraph = {
      nodes: [
        ...first.nodes,
        {
          id: 'ph-1',
          type: 'custom',
          position: { x: 400, y: 282 },
          data: getDefaultNodeData(BlockEnum.StartPlaceholder),
        },
      ],
      edges: [],
    }
    expect(of(graph, 'missing-start')).toHaveLength(1)
  })

  it('两个开始节点也算 missing-start', () => {
    const first = createStartGraph('start-1')
    const start = first.nodes[0]
    expect(start).toBeTruthy()
    const graph: WorkflowGraph = {
      nodes: [...first.nodes, { ...start!, id: 'start-2', position: { x: 400, y: 282 } }],
      edges: [],
    }
    expect(of(graph, 'missing-start')).toHaveLength(1)
  })

  it('未连入边的 LLM 是孤岛，Note 和容器锚点不是', () => {
    const withIsland = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      position: { x: 40, y: 40 },
      nodeId: 'llm-free',
    }).graph
    expect(of(withIsland, 'isolated-node').map((issue) => issue.nodeId)).toEqual(['llm-free'])

    const withNote = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.Note,
      position: { x: 40, y: 40 },
      nodeId: 'note-1',
    }).graph
    expect(of(withNote, 'isolated-node')).toEqual([])

    const withIter = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      position: { x: 80, y: 80 },
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    expect(of(withIter, 'isolated-node').map((issue) => issue.nodeId)).toEqual(['iter-1'])
    expect(of(withIter, 'isolated-node').some((issue) => issue.nodeId === 'iter-start-1')).toBe(
      false,
    )
  })

  it('只有出边的节点不算孤立', () => {
    const withLlm = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const island = addFreeNode(withLlm, {
      type: BlockEnum.Code,
      position: { x: 40, y: 40 },
      nodeId: 'code-out',
    }).graph
    const sink = addFreeNode(island, {
      type: BlockEnum.End,
      position: { x: 400, y: 40 },
      nodeId: 'end-out',
    }).graph
    const linked = extraEdge(sink, 'code-out', 'end-out')
    expect(of(linked, 'isolated-node').map((issue) => issue.nodeId)).not.toContain('code-out')
    expect(of(linked, 'isolated-node').map((issue) => issue.nodeId)).not.toContain('end-out')
  })

  it('含环时报 cycle', () => {
    const withLlm = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withCode = addNodeAfter(withLlm, {
      type: BlockEnum.Code,
      sourceId: 'llm-1',
      nodeId: 'code-1',
    }).graph
    expect(of(withCode, 'cycle')).toEqual([])
    const cyclic = extraEdge(withCode, 'code-1', 'llm-1')
    expect(of(cyclic, 'cycle')).toEqual([expect.objectContaining({ level: 'error', nodeId: null })])
  })

  it('Start 连到 LLM 但 End 游离时，结束节点不可达且 End 是孤岛', () => {
    const withLlm = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withEnd = addFreeNode(withLlm, {
      type: BlockEnum.End,
      position: { x: 800, y: 80 },
      nodeId: 'end-1',
    }).graph
    expect(of(withEnd, 'end-unreachable')).toHaveLength(1)
    expect(of(withEnd, 'isolated-node').map((issue) => issue.nodeId)).toEqual(['end-1'])
  })

  it('空 Iteration 告警，放入子节点后消失', () => {
    const empty = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      position: { x: 80, y: 80 },
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    expect(of(empty, 'empty-container')).toEqual([
      expect.objectContaining({ nodeId: 'iter-1', level: 'warning' }),
    ])

    const filled = addNodeAfter(empty, {
      type: BlockEnum.LLM,
      sourceId: 'iter-start-1',
      nodeId: 'llm-in',
    }).graph
    expect(of(filled, 'empty-container')).toEqual([])
  })

  it('IfElse 未连接的分支告警，接上后消失', () => {
    const withIf = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.IfElse,
      sourceId: 'start-1',
      nodeId: 'if-1',
    }).graph
    expect(of(withIf, 'unconnected-handle').map((issue) => issue.field)).toEqual(['true', 'false'])

    const withIfEnd = addNodeAfter(withIf, {
      type: BlockEnum.End,
      sourceId: 'if-1',
      sourceHandle: 'true',
      nodeId: 'end-if',
    }).graph
    const connected = addNodeAfter(withIfEnd, {
      type: BlockEnum.End,
      sourceId: 'if-1',
      sourceHandle: 'false',
      nodeId: 'end-else',
    }).graph
    expect(of(connected, 'unconnected-handle')).toEqual([])
    expect(of(connected, 'end-unreachable')).toEqual([])
  })

  it('QuestionClassifier 每个类别都是分支出口', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.QuestionClassifier,
      sourceId: 'start-1',
      nodeId: 'qc-1',
    }).graph
    expect(of(graph, 'unconnected-handle').map((issue) => issue.field)).toEqual([
      'class_1',
      'class_2',
    ])
  })

  it('列表变量引用字符串类型时报 var-type-mismatch', () => {
    const graph = patchNodeData(
      addNodeAfter(createStartGraph('start-1'), {
        type: BlockEnum.ListFilter,
        sourceId: 'start-1',
        nodeId: 'list-1',
      }).graph,
      'list-1',
      { variable: ['start-1', 'query'] },
    )
    expect(of(graph, 'var-type-mismatch')).toEqual([
      expect.objectContaining({ nodeId: 'list-1', field: 'variable', level: 'error' }),
    ])
  })

  it('提示词引用不存在的上游变量时报错，合法引用与空选择器不报', () => {
    const validText = patchNodeData(startLlmEnd(), 'llm-1', {
      prompt_template: [{ role: PromptRole.system, text: '{{#start-1.query#}}' }],
    })
    expect(of(validText, 'invalid-var-ref')).toEqual([])

    const badText = patchNodeData(startLlmEnd(), 'llm-1', {
      prompt_template: [{ role: PromptRole.system, text: '{{#ghost.query#}}' }],
    })
    expect(of(badText, 'invalid-var-ref')).toEqual([
      expect.objectContaining({
        nodeId: 'llm-1',
        field: 'text',
        level: 'error',
      }),
    ])

    const emptySelector = patchNodeData(startLlmEnd(), 'llm-1', {
      context: { enabled: true, variable_selector: [] },
    })
    expect(of(emptySelector, 'invalid-var-ref')).toEqual([])

    const badSelector = patchNodeData(startLlmEnd(), 'llm-1', {
      context: { enabled: true, variable_selector: ['start-1', 'nope'] },
    })
    expect(of(badSelector, 'invalid-var-ref')).toEqual([
      expect.objectContaining({ nodeId: 'llm-1', field: 'variable_selector' }),
    ])
  })

  it('图级与节点配置的 code 都能被触发', () => {
    const seen = new Set<string>([
      ...codes({ nodes: [], edges: [] }),
      ...codes(createStartGraph('start-1')),
      ...codes(
        addFreeNode(createStartGraph('start-1'), {
          type: BlockEnum.LLM,
          position: { x: 0, y: 0 },
          nodeId: 'llm-free',
        }).graph,
      ),
      ...codes(
        extraEdge(
          addNodeAfter(
            addNodeAfter(createStartGraph('start-1'), {
              type: BlockEnum.LLM,
              sourceId: 'start-1',
              nodeId: 'llm-1',
            }).graph,
            { type: BlockEnum.Code, sourceId: 'llm-1', nodeId: 'code-1' },
          ).graph,
          'code-1',
          'llm-1',
        ),
      ),
      ...codes(
        addFreeNode(createStartGraph('start-1'), {
          type: BlockEnum.Iteration,
          position: { x: 80, y: 80 },
          nodeId: 'iter-1',
          startId: 'iter-start-1',
        }).graph,
      ),
      ...codes(
        addNodeAfter(createStartGraph('start-1'), {
          type: BlockEnum.IfElse,
          sourceId: 'start-1',
          nodeId: 'if-1',
        }).graph,
      ),
      ...codes(
        patchNodeData(startLlmEnd(), 'llm-1', {
          prompt_template: [{ role: PromptRole.system, text: '{{#ghost.query#}}' }],
        }),
      ),
      ...codes(
        patchNodeData(
          addNodeAfter(createStartGraph('start-1'), {
            type: BlockEnum.ListFilter,
            sourceId: 'start-1',
            nodeId: 'list-1',
          }).graph,
          'list-1',
          { variable: ['start-1', 'query'] },
        ),
      ),
    ])
    expect([...ISSUE_CODES].sort()).toEqual([...seen].sort())
  })
})

describe('validateNode 节点配置', () => {
  it('把适配器返回的 NodeIssue 归一成带 nodeId 的 Issue', () => {
    const data = {
      type: BlockEnum.LLM,
      title: 'LLM',
      desc: '',
      model: { provider: '', name: '', mode: 'chat' },
    }
    expect(validateNode(data, 'llm-1')).toEqual([
      {
        code: 'node-config',
        level: 'error',
        nodeId: 'llm-1',
        field: 'model',
        message: '请选择模型',
      },
    ])
    expect(
      validateNode(
        { ...data, model: { provider: 'openai', name: 'gpt-4', mode: 'chat' } },
        'llm-1',
      ),
    ).toEqual([])
  })

  it('validateGraph 会聚合节点配置错误', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withEnd = patchNodeData(
      addNodeAfter(graph, {
        type: BlockEnum.End,
        sourceId: 'llm-1',
        nodeId: 'end-1',
      }).graph,
      'end-1',
      { outputs: [{ variable: 'result', value_selector: ['llm-1', 'text'] }] },
    )
    expect(of(withEnd, 'node-config')).toEqual([
      expect.objectContaining({ nodeId: 'llm-1', field: 'model' }),
    ])
    expect(of(startLlmEnd(), 'node-config')).toEqual([])
  })

  it('未声明 validate 的节点没有 node-config', () => {
    expect(of(createStartGraph('start-1'), 'node-config')).toEqual([])
  })
})

describe('EdgeValidator', () => {
  it('校验层门口与 graph.canConnect 是同一条实现', () => {
    expect(canConnectEdge).toBe(canConnect)
    const graph = startLlmEnd()
    expect(canConnectEdge(graph, 'start-1', 'llm-1')).toBe(true)
    expect(canConnectEdge(graph, 'llm-1', 'start-1')).toBe(false)
  })
})
