import { describe, expect, it } from 'vitest'
import {
  addNodeAfter,
  createStartGraph,
  patchNodeData,
  addFreeNode,
} from '@mg/worker-flow-core/domain/graph'
import {
  groupIssues,
  nodeIssueBadge,
  nodeIssueBadges,
  validateGraph,
} from '@mg/worker-flow-core/domain/validation'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

function withIterAndInnerLlm() {
  const withIter = addNodeAfter(createStartGraph('start-1'), {
    type: BlockEnum.Iteration,
    sourceId: 'start-1',
    nodeId: 'iter-1',
    startId: 'iter-start-1',
  }).graph
  return addNodeAfter(withIter, {
    type: BlockEnum.LLM,
    sourceId: 'iter-start-1',
    nodeId: 'llm-in',
  }).graph
}

describe('检查清单分组', () => {
  it('容器内节点与容器自身并列，不嵌套', () => {
    const graph = withIterAndInnerLlm()
    const groups = groupIssues(validateGraph(graph).issues, graph.nodes)
    const iter = groups.find((group) => group.nodeId === 'iter-1')
    const llm = groups.find((group) => group.nodeId === 'llm-in')
    expect(iter?.issues.some((issue) => issue.message === '请设置迭代变量')).toBe(true)
    expect(llm?.issues.some((issue) => issue.message === '请选择模型')).toBe(true)
    expect(groups.filter((group) => group.nodeId === 'llm-in')).toHaveLength(1)
  })

  it('容器自身没有问题时不占一条分组', () => {
    const filled = patchNodeData(withIterAndInnerLlm(), 'iter-1', {
      iterator_selector: ['start-1', 'query'],
    })
    const connected = addNodeAfter(filled, {
      type: BlockEnum.End,
      sourceId: 'iter-1',
      nodeId: 'end-1',
    }).graph
    const withEnd = patchNodeData(connected, 'end-1', {
      outputs: [{ variable: 'result', value_selector: ['iter-1', 'output'] }],
    })
    const groups = groupIssues(validateGraph(withEnd).issues, withEnd.nodes)
    expect(groups.some((group) => group.nodeId === 'iter-1')).toBe(false)
    expect(groups.some((group) => group.nodeId === 'llm-in')).toBe(true)
  })

  it('图级问题留在顶层', () => {
    const groups = groupIssues(validateGraph({ nodes: [], edges: [] }).issues, [])
    expect(groups).toEqual([
      expect.objectContaining({
        nodeId: null,
        title: '工作流',
        issues: [expect.objectContaining({ code: 'missing-start' })],
      }),
    ])
  })

  it('分组按画布节点顺序，不按 issue code', () => {
    const withIf = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.IfElse,
      sourceId: 'start-1',
      nodeId: 'if-1',
    }).graph
    const withKnowledge = addFreeNode(withIf, {
      type: BlockEnum.KnowledgeRetrieval,
      position: { x: 40, y: 40 },
      nodeId: 'kr-1',
    }).graph
    const groups = groupIssues(validateGraph(withKnowledge).issues, withKnowledge.nodes)
    const ids = groups.map((group) => group.nodeId)
    expect(ids.indexOf('if-1')).toBeLessThan(ids.indexOf('kr-1'))
  })
})

function expectBadgesMatch(
  issues: ReturnType<typeof validateGraph>['issues'],
  nodes: ReturnType<typeof withIterAndInnerLlm>['nodes'],
) {
  const batch = nodeIssueBadges(issues, nodes)
  expect(batch.size).toBe(nodes.length)
  for (const node of nodes) {
    expect(batch.get(node.id)).toEqual(nodeIssueBadge(issues, nodes, node.id))
  }
}

describe('容器节点徽标', () => {
  it('优先展示容器自身的 error，否则冒泡子节点 error', () => {
    const graph = withIterAndInnerLlm()
    const issues = validateGraph(graph).issues
    expect(nodeIssueBadge(issues, graph.nodes, 'iter-1')).toEqual({
      level: 'error',
      title: '请设置迭代变量',
    })
    expect(nodeIssueBadge(issues, graph.nodes, 'llm-in')).toEqual({
      level: 'error',
      title: '请选择模型',
    })

    const withIterator = patchNodeData(graph, 'iter-1', {
      iterator_selector: ['start-1', 'query'],
    })
    expect(
      nodeIssueBadge(validateGraph(withIterator).issues, withIterator.nodes, 'iter-1'),
    ).toEqual({
      level: 'error',
      title: '请选择模型',
    })
  })

  it('空容器只有 warning 时徽标为 warning', () => {
    const empty = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const withIterator = patchNodeData(empty, 'iter-1', {
      iterator_selector: ['start-1', 'query'],
    })
    expect(
      nodeIssueBadge(validateGraph(withIterator).issues, withIterator.nodes, 'iter-1'),
    ).toEqual({
      level: 'warning',
      title: '容器内没有内容节点',
    })
  })

  it('批算与逐节点徽标同语义', () => {
    const graph = withIterAndInnerLlm()
    expectBadgesMatch(validateGraph(graph).issues, graph.nodes)

    const bubbled = patchNodeData(graph, 'iter-1', {
      iterator_selector: ['start-1', 'query'],
    })
    expectBadgesMatch(validateGraph(bubbled).issues, bubbled.nodes)

    const empty = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const warned = patchNodeData(empty, 'iter-1', {
      iterator_selector: ['start-1', 'query'],
    })
    expectBadgesMatch(validateGraph(warned).issues, warned.nodes)

    const vacant = validateGraph({ nodes: [], edges: [] })
    expectBadgesMatch(vacant.issues, [])
    expect(nodeIssueBadge(vacant.issues, [], 'missing')).toBeNull()
  })
})
