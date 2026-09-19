import { describe, expect, it } from 'vitest'
import { addNodeAfter, createStartGraph, addFreeNode } from '@mg/worker-flow-core/domain/graph'
import { presentGraph } from '@mg/worker-flow-core/domain/canvas'
import {
  CONTAINER_CHILD_EXTENT,
  DEFAULT_VIEWPORT,
  LAYER_LIFT,
  NODE_HEIGHT,
  NODE_WIDTH,
  NOTE_HEIGHT,
  NOTE_WIDTH,
  START_INITIAL_POSITION,
} from '@mg/worker-flow-core/constants/workflow'
import { AppMode, BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import {
  DSL_V1,
  EXAMPLE_DSL,
  migrateDslDocument,
  parseDsl,
  parseDslDocument,
  resolveDslVersion,
  serializeDsl,
  toDsl,
} from '..'
import { CANVAS_NODE_DATA_KEYS } from '../persist-data'

describe('dsl', () => {
  it('把没有 version 的旧 YAML 视为 v1 并迁到现行版本', () => {
    expect(resolveDslVersion({})).toBe(DSL_V1)
    const migrated = migrateDslDocument({
      kind: 'app',
      app: { name: '旧稿', mode: 'workflow' },
      workflow: { graph: { nodes: [], edges: [] } },
    })
    expect(migrated.version).toBe('0.7.0')

    const doc = parseDslDocument(`kind: app
app:
  name: 无版本
  mode: workflow
workflow:
  graph:
    nodes:
      - id: start-1
        type: custom
        data:
          type: start
          title: 开始
        position: { x: 80, y: 280 }
    edges: []
`)
    expect(doc.graph.nodes[0]?.data.type).toBe(BlockEnum.Start)
    expect(serializeDsl(doc.graph)).toContain('version: 0.7.0')
  })

  it('parses the official-shaped example graph', () => {
    const graph = parseDsl(EXAMPLE_DSL)
    expect(graph.nodes).toHaveLength(3)
    expect(graph.edges).toHaveLength(2)
    expect(graph.nodes.map((node) => node.data.type)).toEqual([
      BlockEnum.Start,
      BlockEnum.LLM,
      BlockEnum.End,
    ])
    expect(graph.nodes[0]?.position).toEqual({ ...START_INITIAL_POSITION })
    expect(graph.nodes[0]?.type).toBe('custom')
    expect(graph.edges[0]?.sourceHandle).toBe('source')
    expect(graph.edges[0]?.targetHandle).toBe('target')
  })

  it('round-trips start/llm/end into Dify DSL fields', () => {
    const graph = parseDsl(EXAMPLE_DSL)
    const yaml = serializeDsl(graph, { name: '示例工作流' })
    const again = parseDsl(yaml)
    const endData = again.nodes[2]!.data

    expect(graph.viewport).toEqual({ ...DEFAULT_VIEWPORT })
    expect(again.viewport).toEqual(graph.viewport)
    expect(again.nodes).toHaveLength(3)
    expect(again.edges).toHaveLength(2)
    // 用守卫真正收窄，而不是把判别联合降级成全字段并集去读 outputs
    if (!isNodeType(endData, BlockEnum.End)) throw new Error('第三个节点应当是 end')
    expect(endData.outputs?.[0]?.variable).toBe('result')
    expect(yaml).toContain('kind: app')
    expect(yaml).toContain('type: start')
    expect(yaml).toContain('type: llm')
    expect(yaml).toContain('type: end')
    expect(yaml).toContain('version: 0.7.0')
    expect(yaml).toContain('use_icon_as_answer_icon')
    expect(toDsl(graph).workflow.version).toBe('0.1')
  })

  it('往返 features / dependencies，并把 variable-assigner 映射为 aggregator', () => {
    const yaml = serializeDsl(createStartGraph('start-1'), {
      features: { file_upload: { enabled: true } },
      dependencies: [{ type: 'plugin', plugin_unique_identifier: 'langgenius/foo:1.0' }],
    })
    const doc = parseDslDocument(yaml)
    expect(doc.features).toEqual({ file_upload: { enabled: true } })
    expect(doc.dependencies).toEqual([
      { type: 'plugin', plugin_unique_identifier: 'langgenius/foo:1.0' },
    ])

    const mapped = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: agg-1
        data:
          type: variable-assigner
          title: 聚合
          variables:
            - [start-1, query]
          output_type: string
`)
    expect(mapped.nodes[0]?.data.type).toBe(BlockEnum.VariableAggregator)
  })

  it('导出 Note / 锚点用 Dify 画布 type，导入后内部仍是 custom', () => {
    const withNote = addFreeNode(createStartGraph('start-1'), {
      type: BlockEnum.Note,
      position: { x: 80, y: 80 },
      nodeId: 'note-1',
    }).graph
    const withIter = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const noteYaml = serializeDsl(withNote)
    const iterYaml = serializeDsl(withIter)
    expect(noteYaml).toContain('type: custom-note')
    expect(iterYaml).toContain('type: custom-iteration-start')
    expect(parseDsl(noteYaml).nodes.find((node) => node.id === 'note-1')?.type).toBe('custom')
    expect(parseDsl(iterYaml).nodes.find((node) => node.id === 'iter-start-1')?.type).toBe('custom')
  })

  it('导入手册 Note 示例并保留 theme / author / text', () => {
    const graph = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: node_note_01
        type: custom-note
        position: { x: 80, y: 60 }
        width: 320
        height: 140
        data:
          type: note
          title: 便签
          desc: ""
          text: "## 业务流程说明"
          theme: blue
          author: 架构师 Owen
          showAuthor: true
`)
    const note = graph.nodes.find((node) => node.id === 'node_note_01')
    expect(note?.type).toBe('custom')
    expect(note?.data).toMatchObject({
      type: BlockEnum.Note,
      title: '便签',
      text: '## 业务流程说明',
      theme: 'blue',
      author: '架构师 Owen',
      showAuthor: true,
    })
    const yaml = serializeDsl(graph)
    expect(yaml).toContain('type: custom-note')
    expect(yaml).toContain('theme: blue')
    expect(yaml).toContain('showAuthor: true')
  })

  it('把历史 theme purple 收成手册 violet', () => {
    const graph = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: note-1
        type: custom-note
        data:
          type: note
          title: 便签
          theme: purple
`)
    expect(graph.nodes[0]?.data).toMatchObject({ theme: 'violet' })
    const yaml = serializeDsl(graph)
    expect(yaml).toContain('theme: violet')
    expect(yaml).not.toContain('theme: purple')
  })

  it('导出缺宽高的 Note 用便签尺寸', () => {
    const graph = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: note-1
        type: custom-note
        data:
          type: note
          title: 便签
`)
    const exported = toDsl(graph).workflow.graph.nodes[0]
    expect(exported?.width).toBe(NOTE_WIDTH)
    expect(exported?.height).toBe(NOTE_HEIGHT)
  })

  it('认 Dify 导出的 custom-note：data.type 为空仍是便签', () => {
    const graph = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: note_intro
        type: custom-note
        width: 683
        height: 255
        data:
          type: ''
          title: ''
          theme: blue
          author: Dify
          showAuthor: false
          text: '{"root":{"children":[]}}'
`)
    const note = graph.nodes.find((node) => node.id === 'note_intro')
    expect(note?.data.type).toBe(BlockEnum.Note)
    expect(note?.type).toBe('custom')
    expect(note?.width).toBe(683)
    expect(note?.height).toBe(255)
    expect(note?.data).toMatchObject({
      theme: 'blue',
      author: 'Dify',
      showAuthor: false,
    })
    const exported = toDsl(graph).workflow.graph.nodes[0]
    expect(exported?.type).toBe('custom-note')
    expect(exported?.data).toMatchObject({ type: BlockEnum.Note, theme: 'blue' })
  })

  it('round-trips container parentId without writing parentNode', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Iteration,
      sourceId: 'start-1',
      nodeId: 'iter-1',
      startId: 'iter-start-1',
    }).graph
    const yaml = serializeDsl(graph, { name: '迭代工作流' })
    const again = parseDsl(yaml)
    const child = again.nodes.find((node) => node.id === 'iter-start-1')

    expect(yaml).toContain('parentId: iter-1')
    expect(yaml).not.toContain('parentNode:')
    expect(child?.parentNode).toBe('iter-1')
    expect(child?.extent).toEqual(CONTAINER_CHILD_EXTENT)
    expect(child?.data.isInIteration).toBe(true)
    expect(child?.data.iteration_id).toBe('iter-1')
    for (const node of toDsl(graph).workflow.graph.nodes) {
      for (const key of CANVAS_NODE_DATA_KEYS) {
        expect(node.data as Record<string, unknown>).not.toHaveProperty(key)
      }
    }
    expect(yaml).not.toContain('iteration_id:')
    expect(yaml).not.toContain('_runningStatus:')
  })

  it('drops canvas node-data fields that have no parentId', () => {
    const graph = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: a
        data:
          type: llm
          title: LLM
          selected: true
          _runningStatus: running
          isInIteration: true
          iteration_id: ghost
`)
    const data = graph.nodes[0]!.data
    expect(data.selected).toBe(false)
    expect(data._runningStatus).toBeUndefined()
    expect(data.isInIteration).toBeUndefined()
    expect(data.iteration_id).toBeUndefined()
  })

  it('hydrates edge container flags from parentId, not from YAML', () => {
    const graph = parseDsl(`workflow:
  graph:
    nodes:
      - id: iter-1
        data:
          type: iteration
          title: 迭代
        position: { x: 0, y: 0 }
      - id: a
        parentId: iter-1
        data:
          type: llm
          title: A
        position: { x: 40, y: 40 }
      - id: b
        parentId: iter-1
        data:
          type: end
          title: B
        position: { x: 80, y: 40 }
    edges:
      - id: e1
        source: a
        target: b
        data:
          sourceType: llm
          targetType: end
`)
    expect(graph.edges[0]?.data.isInIteration).toBe(true)
    expect(graph.edges[0]?.data.isInLoop).toBe(false)
  })

  it('round-trips app mode and environment variables', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Answer,
      sourceId: 'start-1',
      nodeId: 'ans-1',
      mode: AppMode.AdvancedChat,
    }).graph
    const yaml = serializeDsl(graph, {
      name: '对话流',
      mode: AppMode.AdvancedChat,
      environmentVariables: [
        { id: 'env-1', name: 'API_KEY', value: 'secret', value_type: VarType.string },
      ],
      conversationVariables: [
        { id: 'conv-1', name: 'user_name', value: '', value_type: VarType.string },
      ],
    })
    const doc = parseDslDocument(yaml)

    expect(yaml).toContain('mode: advanced-chat')
    expect(yaml).toContain('API_KEY')
    expect(doc.mode).toBe(AppMode.AdvancedChat)
    expect(doc.environmentVariables[0]?.name).toBe('API_KEY')
    expect(doc.conversationVariables[0]?.name).toBe('user_name')
    expect(doc.graph.nodes.some((node) => node.data.type === BlockEnum.Answer)).toBe(true)
  })

  it('serializes a lifted canvas without writing LAYER_LIFT', () => {
    const graph = addNodeAfter(createStartGraph('start-1'), {
      type: BlockEnum.Loop,
      sourceId: 'start-1',
      nodeId: 'loop-1',
      startId: 'loop-start-1',
      endId: 'loop-end-1',
    }).graph
    const lifted = presentGraph(graph, 'loop-1')
    const dsl = toDsl(lifted)
    const zIndexes = [
      ...dsl.workflow.graph.nodes.map((node) => node.zIndex),
      ...dsl.workflow.graph.edges.map((edge) => edge.zIndex),
    ]

    expect(lifted.nodes.some((node) => (node.zIndex ?? 0) >= LAYER_LIFT)).toBe(true)
    expect(zIndexes.every((z) => typeof z !== 'number' || z < LAYER_LIFT)).toBe(true)
    expect(
      parseDsl(serializeDsl(lifted)).nodes.every((node) => (node.zIndex ?? 0) < LAYER_LIFT),
    ).toBe(true)
  })
})

/**
 * 解析入口收的是用户导入的任意 YAML。这些用例锁住各处校验分支——它们一度因为
 * 输入被断言成 DifyAppDsl 而被类型系统判定为「恒真」，删掉就会让畸形 DSL 静默污染画布。
 */
describe('dsl 解析对畸形输入的容错', () => {
  it('非对象的顶层 YAML 直接报错', () => {
    expect(() => parseDsl('- 1\n- 2\n')).toThrow('DSL 不是有效的 YAML 对象')
    expect(() => parseDsl('just a string')).toThrow('DSL 不是有效的 YAML 对象')
  })

  it('缺少 workflow.graph.nodes / edges 时报错而非产出空图', () => {
    expect(() => parseDsl('app:\n  name: x\n')).toThrow('workflow.graph.nodes / edges')
    expect(() => parseDsl('workflow:\n  graph: {}\n')).toThrow('workflow.graph.nodes / edges')
    expect(() => parseDsl('workflow:\n  graph:\n    nodes: {}\n    edges: []\n')).toThrow(
      'workflow.graph.nodes / edges',
    )
  })

  const minimal = 'workflow:\n  graph:\n    nodes: []\n    edges: []\n'

  it('app.name 不是字符串时退回默认名，而不是把数字当字符串带下去', () => {
    expect(parseDslDocument(`app:\n  name: 42\n${minimal}`).name).toBe('未命名工作流')
    expect(parseDslDocument(minimal).name).toBe('未命名工作流')
    expect(parseDslDocument(`app:\n  name: 我的工作流\n${minimal}`).name).toBe('我的工作流')
  })

  it('未知 app.mode 退回 Workflow', () => {
    expect(parseDslDocument(`app:\n  mode: nonsense\n${minimal}`).mode).toBe(AppMode.Workflow)
    expect(parseDslDocument(`app:\n  mode: advanced-chat\n${minimal}`).mode).toBe(
      AppMode.AdvancedChat,
    )
  })

  it('残缺的 viewport 整体丢弃，不把 NaN 带进画布', () => {
    const broken =
      'workflow:\n  graph:\n    nodes: []\n    edges: []\n    viewport:\n      x: 1\n      y: 2\n'
    expect(parseDsl(broken).viewport).toBeUndefined()

    const whole =
      'workflow:\n  graph:\n    nodes: []\n    edges: []\n    viewport:\n      x: 1\n      y: 2\n      zoom: 0.5\n'
    expect(parseDsl(whole).viewport).toEqual({ x: 1, y: 2, zoom: 0.5 })
  })

  it('非数组的变量列表退化为空数组', () => {
    const doc = parseDslDocument(
      `workflow:\n  graph:\n    nodes: []\n    edges: []\n  environment_variables: oops\n`,
    )
    expect(doc.environmentVariables).toEqual([])
    expect(doc.conversationVariables).toEqual([])
  })

  it('节点缺 title 时回落到 type，两者都缺才用「节点」', () => {
    const nodes = (body: string) =>
      parseDsl(`workflow:\n  graph:\n    edges: []\n    nodes:\n${body}`).nodes

    expect(nodes('      - id: a\n        data:\n          type: llm\n')[0]?.data.title).toBe('llm')
    expect(nodes('      - id: a\n        data: {}\n')[0]?.data.title).toBe('节点')
    expect(nodes('      - id: a\n        data:\n          title: 88\n')[0]?.data.title).toBe('节点')
  })

  it('对象型的变量值不会被拼成 [object Object]', () => {
    const doc = parseDslDocument(
      `workflow:\n  graph:\n    nodes: []\n    edges: []\n  environment_variables:\n    - name: v\n      value:\n        nested: 1\n`,
    )
    expect(doc.environmentVariables[0]?.value).toBe('')
  })
})

describe('dsl 对未知节点类型的降级与无损往返', () => {
  const futureDsl = `workflow:
  graph:
    nodes:
      - id: start-1
        data:
          type: start
          title: 开始
        position: { x: 0, y: 0 }
      - id: future-1
        data:
          type: some-future-node
          title: 未来节点
          widget_id: abc-123
          nested:
            enabled: true
        position: { x: 10, y: 20 }
    edges:
      - id: e1
        source: start-1
        target: future-1
        data:
          sourceType: start
          targetType: some-future-node
`

  it('含未知 type 的 DSL 导入成功，画布节点降级为 unknown', () => {
    const graph = parseDsl(futureDsl)
    const future = graph.nodes.find((node) => node.id === 'future-1')

    expect(graph.nodes).toHaveLength(2)
    expect(future?.data.type).toBe(BlockEnum.Unknown)
    if (!future || !isNodeType(future.data, BlockEnum.Unknown)) throw new Error('应当是 unknown')
    expect(future.data.title).toBe('未来节点')
    expect(future.data._unknownType).toBe('some-future-node')
    expect(future.data._raw).toMatchObject({
      type: 'some-future-node',
      title: '未来节点',
      widget_id: 'abc-123',
      nested: { enabled: true },
    })
    expect(graph.edges[0]?.data.targetType).toBe(BlockEnum.Unknown)
    expect(graph.edges[0]?.data.sourceType).toBe(BlockEnum.Start)
  })

  it('导出写回原始 type 与字段，不把 unknown / _raw 写进 DSL', () => {
    const graph = parseDsl(futureDsl)
    const exported = toDsl(graph, { name: '未知节点往返' })
    const node = exported.workflow.graph.nodes.find((item) => item.id === 'future-1')
    const edge = exported.workflow.graph.edges.find((item) => item.id === 'e1')
    const yaml = serializeDsl(graph)

    expect(node?.data).toMatchObject({
      type: 'some-future-node',
      title: '未来节点',
      widget_id: 'abc-123',
      nested: { enabled: true },
    })
    expect(node?.data).not.toHaveProperty('_raw')
    expect(node?.data).not.toHaveProperty('_unknownType')
    expect(edge?.data).toMatchObject({
      sourceType: 'start',
      targetType: 'some-future-node',
    })
    expect(yaml).toContain('type: some-future-node')
    expect(yaml).toContain('widget_id: abc-123')
    expect(yaml).not.toContain('_raw')
    expect(yaml).not.toContain('_unknownType')
    expect(yaml).not.toContain('type: unknown')
  })

  it('再导入后未知节点字段仍然完整', () => {
    const yaml = serializeDsl(parseDsl(futureDsl))
    const again = parseDsl(yaml)
    const future = again.nodes.find((node) => node.id === 'future-1')

    expect(future?.data.type).toBe(BlockEnum.Unknown)
    if (!future || !isNodeType(future.data, BlockEnum.Unknown)) throw new Error('应当仍是 unknown')
    expect(future.data._unknownType).toBe('some-future-node')
    expect(future.data._raw.widget_id).toBe('abc-123')
    expect(again.edges[0]?.data.targetType).toBe(BlockEnum.Unknown)
  })

  it('导出已改名节点用手册字段，不含旧别名', () => {
    const types = [
      BlockEnum.Code,
      BlockEnum.Assigner,
      BlockEnum.ListFilter,
      BlockEnum.HumanInput,
      BlockEnum.HttpRequest,
      BlockEnum.Agent,
      BlockEnum.TriggerWebhook,
      BlockEnum.AgentV2,
      BlockEnum.KnowledgeBase,
      BlockEnum.DataSource,
    ] as const
    let graph: WorkflowGraph = createStartGraph('start-1')
    types.forEach((type, index) => {
      graph = addFreeNode(graph, {
        type,
        position: { x: 80, y: 80 + index * 20 },
        nodeId: `${type}-1`,
      }).graph
    })
    const yaml = serializeDsl(graph)
    expect(yaml).not.toContain('code_variables')
    expect(yaml).not.toContain('code_outputs')
    expect(yaml).not.toContain('assigner_items')
    expect(yaml).not.toContain('query_variable_selector')
    expect(yaml).toContain('type: code')
    expect(yaml).toContain('type: assigner')
    expect(yaml).toContain('type: list-operator')
    expect(yaml).toContain('type: human-input')
    expect(yaml).toContain('type: http-request')
    expect(yaml).toContain('type: agent')
    expect(yaml).toContain('type: trigger-webhook')
    expect(yaml).toContain('type: agent-v2')
    expect(yaml).toContain('type: knowledge-index')
    expect(yaml).toContain('type: datasource')
    expect(yaml).toContain('agent_strategy_name:')
    expect(yaml).toContain('agent_parameters:')
    expect(yaml).toContain('filter_by:')
    expect(yaml).toContain('form_content:')
    expect(yaml).toContain('ssl_verify:')
    expect(yaml).toContain('authorization:')
  })

  it('手册内的 Trigger 不再降级为 unknown', () => {
    const graph = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: hook-1
        data:
          type: trigger-webhook
          title: Webhook
          webhook_url: https://example.com
`)
    const node = graph.nodes[0]
    expect(node?.data.type).toBe(BlockEnum.TriggerWebhook)
    if (!node || !isNodeType(node.data, BlockEnum.TriggerWebhook)) {
      throw new Error('应当是 trigger-webhook')
    }
    expect(node.data.webhook_url).toBe('https://example.com')
    expect(toDsl(graph).workflow.graph.nodes[0]?.data).toMatchObject({
      type: 'trigger-webhook',
      webhook_url: 'https://example.com',
    })
  })

  it('未知节点不沿用 DSL 里残留的容器宽高', () => {
    const graph = parseDsl(`workflow:
  graph:
    edges: []
    nodes:
      - id: future-1
        data:
          type: some-future-node
          title: 未来节点
        position: { x: 10, y: 20 }
        width: 520
        height: 228
`)
    const node = graph.nodes[0]
    expect(node?.width).toBe(NODE_WIDTH)
    expect(node?.height).toBe(NODE_HEIGHT)
    expect(node?.style).toEqual({ width: `${NODE_WIDTH}px`, height: `${NODE_HEIGHT}px` })
    expect(toDsl(graph).workflow.graph.nodes[0]).toMatchObject({
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    })
  })
})

describe('YAML env secret 开关', () => {
  const secret = {
    id: 'token',
    name: 'TOKEN',
    value: 'super-secret',
    value_type: VarType.secret,
    description: '',
  }

  it('默认明文写出；redactSecrets 置空；导入可忽略明文', () => {
    const graph = createStartGraph('start-1')
    const plain = serializeDsl(graph, { environmentVariables: [secret] })
    expect(plain).toContain('super-secret')

    const redacted = toDsl(graph, { environmentVariables: [secret], redactSecrets: true })
    expect(redacted.workflow.environment_variables?.[0]).toEqual(
      expect.objectContaining({ value: '' }),
    )
    expect(
      serializeDsl(graph, { environmentVariables: [secret], redactSecrets: true }),
    ).not.toContain('super-secret')

    const imported = parseDslDocument(plain, undefined, { redactSecrets: true })
    expect(imported.environmentVariables[0]?.value).toBe('')
    expect(parseDslDocument(plain).environmentVariables[0]?.value).toBe('super-secret')
  })
})
