import { describe, expect, it } from 'vitest'
import {
  canBeConnectionSource,
  canBeConnectionTarget,
  getAvailableNextBlocks,
  getAvailablePrevBlocks,
  getDefaultNodeData,
  getPaletteBlocks,
  getNodeOutputVars,
  getSourceHandles,
  hasRegisteredType,
  isAnchorType,
  isContainerType,
  isProtectedType,
  opensConfigPanel,
} from '@mg/worker-flow-core/domain/node-rules'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('生产节点注册表', () => {
  it('keeps palette order and groups', () => {
    expect(nodeRegistry.paletteMetas().map((item) => item.type)).toEqual([
      BlockEnum.Start,
      BlockEnum.TriggerSchedule,
      BlockEnum.TriggerWebhook,
      BlockEnum.TriggerPlugin,
      BlockEnum.LLM,
      BlockEnum.KnowledgeRetrieval,
      BlockEnum.KnowledgeBase,
      BlockEnum.DataSource,
      BlockEnum.Agent,
      BlockEnum.AgentV2,
      BlockEnum.Tool,
      BlockEnum.IfElse,
      BlockEnum.Code,
      BlockEnum.HttpRequest,
      BlockEnum.TemplateTransform,
      BlockEnum.QuestionClassifier,
      BlockEnum.ParameterExtractor,
      BlockEnum.DocExtractor,
      BlockEnum.ListFilter,
      BlockEnum.Assigner,
      BlockEnum.VariableAggregator,
      BlockEnum.Iteration,
      BlockEnum.Loop,
      BlockEnum.HumanInput,
      BlockEnum.Answer,
      BlockEnum.End,
    ])
  })

  it('手册 32 种节点都已注册', () => {
    const handbook = [
      BlockEnum.Start,
      BlockEnum.StartPlaceholder,
      BlockEnum.End,
      BlockEnum.Answer,
      BlockEnum.LLM,
      BlockEnum.KnowledgeRetrieval,
      BlockEnum.KnowledgeBase,
      BlockEnum.Agent,
      BlockEnum.AgentV2,
      BlockEnum.Tool,
      BlockEnum.IfElse,
      BlockEnum.Code,
      BlockEnum.HttpRequest,
      BlockEnum.TemplateTransform,
      BlockEnum.QuestionClassifier,
      BlockEnum.ParameterExtractor,
      BlockEnum.DocExtractor,
      BlockEnum.ListFilter,
      BlockEnum.Assigner,
      BlockEnum.VariableAggregator,
      BlockEnum.Iteration,
      BlockEnum.IterationStart,
      BlockEnum.Loop,
      BlockEnum.LoopStart,
      BlockEnum.LoopEnd,
      BlockEnum.HumanInput,
      BlockEnum.Note,
      BlockEnum.DataSource,
      BlockEnum.DataSourceEmpty,
      BlockEnum.TriggerSchedule,
      BlockEnum.TriggerWebhook,
      BlockEnum.TriggerPlugin,
    ]
    expect(handbook).toHaveLength(32)
    for (const type of handbook) expect(hasRegisteredType(type)).toBe(true)
    expect(hasRegisteredType(BlockEnum.Unknown)).toBe(false)
    expect(hasRegisteredType(BlockEnum.VariableAssigner)).toBe(false)
  })

  it('looks up definition fields in O(1)', () => {
    expect(nodeRegistry.titleOf(BlockEnum.LLM)).toBe('LLM')
    expect(nodeRegistry.colorOf(BlockEnum.LLM)).toBe('#6172f3')
    expect(nodeRegistry.kindOf(BlockEnum.LLM)).toBe('base')
    expect(nodeRegistry.iconOf(BlockEnum.LLM)).toBe('Sparkles')
    expect(nodeRegistry.kindOf(BlockEnum.Iteration)).toBe('container')
    expect(nodeRegistry.kindOf(BlockEnum.LoopStart)).toBe('anchor')
    expect(nodeRegistry.kindOf(BlockEnum.Note)).toBe('note')
    expect(nodeRegistry.kindOf(BlockEnum.Unknown)).toBe('unknown')
    expect(nodeRegistry.kindOf(BlockEnum.TriggerWebhook)).toBe('base')
    expect(nodeRegistry.has(BlockEnum.Unknown)).toBe(false)
    expect(nodeRegistry.has(BlockEnum.TriggerWebhook)).toBe(true)
    expect(nodeRegistry.defaultDataOf(BlockEnum.TriggerWebhook)).toMatchObject({
      type: BlockEnum.TriggerWebhook,
    })
  })

  it('preserves default data and output vars', () => {
    expect(getDefaultNodeData(BlockEnum.Start).variables?.[0]?.variable).toBe('query')
    expect(getDefaultNodeData(BlockEnum.LLM).model?.mode).toBe('chat')
    expect(getDefaultNodeData(BlockEnum.Note).title).toBe('便签')
    expect(getDefaultNodeData(BlockEnum.Note).theme).toBe('blue')
    expect(getDefaultNodeData(BlockEnum.Note).author).toBe('作者')
    expect(getDefaultNodeData(BlockEnum.Note).showAuthor).toBe(true)
    expect(getDefaultNodeData(BlockEnum.Note).text).toBe('')
    expect(getDefaultNodeData(BlockEnum.Loop).loop_count).toBe(10)
    expect(getDefaultNodeData(BlockEnum.Loop).logical_operator).toBe('and')
    expect(getDefaultNodeData(BlockEnum.IterationStart).title).toBe('')
    expect(
      getNodeOutputVars(getDefaultNodeData(BlockEnum.HttpRequest)).map((item) => item.variable),
    ).toEqual(['body', 'status_code', 'headers', 'files'])
    expect(nodeRegistry.metaOf(BlockEnum.Start)?.isSingleton).toBe(true)
    expect(nodeRegistry.metaOf(BlockEnum.Note)).toBeUndefined()
  })

  it('classifies node kinds without type lists in callers', () => {
    expect(isContainerType(BlockEnum.Loop)).toBe(true)
    expect(isAnchorType(BlockEnum.LoopEnd)).toBe(true)
    expect(nodeRegistry.isNote(BlockEnum.Note)).toBe(true)
    expect(isProtectedType(BlockEnum.Start)).toBe(true)
    expect(opensConfigPanel(BlockEnum.LLM)).toBe(true)
    expect(opensConfigPanel(BlockEnum.Iteration)).toBe(true)
    expect(opensConfigPanel(BlockEnum.Note)).toBe(false)
    expect(opensConfigPanel(BlockEnum.Unknown)).toBe(false)
    expect(opensConfigPanel(BlockEnum.TriggerWebhook)).toBe(true)
    expect(opensConfigPanel(BlockEnum.LoopStart)).toBe(false)
    expect(isProtectedType(BlockEnum.LoopEnd)).toBe(true)
    expect(isProtectedType(BlockEnum.LLM)).toBe(false)
  })

  it('maps connection endpoints from plugin flags, matching the previous type bans', () => {
    const types = [
      BlockEnum.Start,
      BlockEnum.LLM,
      BlockEnum.End,
      BlockEnum.Note,
      BlockEnum.LoopStart,
      BlockEnum.LoopEnd,
      BlockEnum.IterationStart,
      BlockEnum.Iteration,
      BlockEnum.Answer,
    ]
    for (const source of types) {
      for (const target of types) {
        const bannedSource =
          source === BlockEnum.End || source === BlockEnum.LoopEnd || source === BlockEnum.Note
        const bannedTarget =
          target === BlockEnum.Start ||
          target === BlockEnum.Note ||
          (isAnchorType(target) && target !== BlockEnum.LoopEnd)
        expect(canBeConnectionSource(source) && canBeConnectionTarget(target)).toBe(
          !bannedSource && !bannedTarget,
        )
      }
    }
  })

  it('attaches a lazy panel loader without importing Vue panels into domain', () => {
    expect(typeof nodeRegistry.panelLoaderOf(BlockEnum.LLM)).toBe('function')
    // Start 已 schema 化，无自定义 panelLoader；仍可通过 formSchema + SchemaDrivenPanel 打开
    expect(nodeRegistry.panelLoaderOf(BlockEnum.Start)).toBeUndefined()
    expect(nodeRegistry.formSchemaOf(BlockEnum.Start)).toBeTruthy()
    expect(nodeRegistry.panelLoaderOf(BlockEnum.LoopStart)).toBeUndefined()
  })

  it('keeps connection pools and handles', () => {
    expect(getAvailableNextBlocks(BlockEnum.End)).toEqual([])
    expect(getAvailableNextBlocks(BlockEnum.Start, { mode: AppMode.Workflow })).toContain(
      BlockEnum.End,
    )
    expect(getAvailableNextBlocks(BlockEnum.Start, { mode: AppMode.AdvancedChat })).toContain(
      BlockEnum.Answer,
    )
    expect(getAvailableNextBlocks(BlockEnum.LLM, { insideContainer: true })).not.toContain(
      BlockEnum.Iteration,
    )
    expect(getPaletteBlocks(AppMode.Workflow)).toContain(BlockEnum.TriggerWebhook)
    expect(getPaletteBlocks(AppMode.Workflow)).toContain(BlockEnum.DataSource)
    expect(getAvailableNextBlocks(BlockEnum.Start, { mode: AppMode.Workflow })).not.toContain(
      BlockEnum.TriggerWebhook,
    )
    expect(getAvailablePrevBlocks(BlockEnum.Start)).toEqual([])
    expect(getAvailablePrevBlocks(BlockEnum.LoopEnd, { insideContainer: true })).toContain(
      BlockEnum.LLM,
    )
    expect(getSourceHandles(getDefaultNodeData(BlockEnum.IfElse)).map((item) => item.id)).toEqual([
      'true',
      'false',
    ])
    expect(getSourceHandles(getDefaultNodeData(BlockEnum.End))).toEqual([])
  })

  it('renders node preview from the definition', () => {
    expect(nodeRegistry.previewOf(getDefaultNodeData(BlockEnum.Start))).toEqual({
      kind: 'chips',
      items: ['query'],
      empty: '设置输入变量',
    })
    expect(nodeRegistry.previewOf(getDefaultNodeData(BlockEnum.LLM))).toEqual({
      kind: 'text',
      text: '设置提示词',
    })
    expect(nodeRegistry.previewOf(getDefaultNodeData(BlockEnum.IfElse))).toEqual({ kind: 'none' })
    expect(nodeRegistry.previewOf(getDefaultNodeData(BlockEnum.Loop))).toEqual({
      kind: 'text',
      text: '最多 10 次',
    })
  })

  it('Answer 与 End 都是终点：不能当前驱、不能插在连线中间，但 Answer 仍可作出边', () => {
    expect(nodeRegistry.get(BlockEnum.Answer)?.rules?.isEnd).toBe(true)
    expect(nodeRegistry.get(BlockEnum.End)?.rules?.isEnd).toBe(true)
    expect(nodeRegistry.get(BlockEnum.Answer)?.rules?.noOutgoing).toBeUndefined()
    expect(canBeConnectionSource(BlockEnum.Answer)).toBe(true)
    expect(canBeConnectionSource(BlockEnum.End)).toBe(false)
    expect(nodeRegistry.insertableBlocksOf(BlockEnum.Start)).not.toContain(BlockEnum.End)
    expect(
      nodeRegistry.insertableBlocksOf(BlockEnum.Start, { mode: AppMode.AdvancedChat }),
    ).not.toContain(BlockEnum.Answer)
  })

  it('http-request 的 validate 能力位在默认数据上会报 URL 为空', () => {
    const data = nodeRegistry.defaultDataOf(BlockEnum.HttpRequest)
    expect(nodeRegistry.validateNode(data)).toEqual([
      { level: 'error', field: 'url', message: '请填写请求地址' },
    ])
    expect(nodeRegistry.validateNode({ ...data, url: 'https://example.com' })).toEqual([])
  })

  it('LLM / IfElse / Iteration / Code 的默认或空配置会报节点级错误', () => {
    const llm = nodeRegistry.defaultDataOf(BlockEnum.LLM)
    expect(nodeRegistry.validateNode(llm)).toEqual([
      { level: 'error', field: 'model', message: '请选择模型' },
    ])
    expect(
      nodeRegistry.validateNode({
        ...llm,
        model: { provider: 'openai', name: 'gpt-4', mode: 'chat' },
      }),
    ).toEqual([])

    const ifElse = nodeRegistry.defaultDataOf(BlockEnum.IfElse)
    expect(nodeRegistry.validateNode(ifElse)).toEqual([
      { level: 'error', field: 'cases', message: 'IF 不能为空' },
    ])
    expect(nodeRegistry.validateNode({ ...ifElse, cases: [] })).toEqual([
      { level: 'error', field: 'cases', message: 'IF 不能为空' },
    ])
    expect(
      nodeRegistry.validateNode({
        ...ifElse,
        cases: [
          {
            case_id: 'true',
            logical_operator: 'and',
            conditions: [
              {
                id: 'c1',
                variable_selector: [],
                comparison_operator: 'is',
                value: '',
              },
            ],
          },
        ],
      }),
    ).toEqual([{ level: 'error', field: 'cases', message: 'IF 不能为空' }])
    expect(
      nodeRegistry.validateNode({
        ...ifElse,
        cases: [
          {
            case_id: 'true',
            logical_operator: 'and',
            conditions: [
              {
                id: 'c1',
                variable_selector: ['start-1', 'query'],
                comparison_operator: 'is',
                value: 'ok',
              },
            ],
          },
        ],
      }),
    ).toEqual([])

    const iteration = nodeRegistry.defaultDataOf(BlockEnum.Iteration)
    expect(nodeRegistry.validateNode(iteration)).toEqual([
      { level: 'error', field: 'iterator_selector', message: '请设置迭代变量' },
    ])
    expect(
      nodeRegistry.validateNode({ ...iteration, iterator_selector: ['start-1', 'query'] }),
    ).toEqual([])

    const code = nodeRegistry.defaultDataOf(BlockEnum.Code)
    expect(nodeRegistry.validateNode(code)).toEqual([])
    expect(nodeRegistry.validateNode({ ...code, code: '   ' })).toEqual([
      { level: 'error', field: 'code', message: '请填写代码' },
    ])
  })

  it('其余可配置节点的默认或空配置会报节点级错误', () => {
    const modelIssue = { level: 'error' as const, field: 'model', message: '请选择模型' }
    const queryIssue = {
      level: 'error' as const,
      field: 'query_variable_selector',
      message: '请选择查询变量',
    }
    const extractorQuery = { level: 'error' as const, field: 'query', message: '请选择查询变量' }

    expect(nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.Agent))).toEqual([
      modelIssue,
    ])
    expect(nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.Tool))).toEqual([
      { level: 'error', field: 'tool_name', message: '请选择工具' },
    ])
    expect(
      nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.ParameterExtractor)),
    ).toEqual([modelIssue, extractorQuery])
    expect(
      nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.QuestionClassifier)),
    ).toEqual([modelIssue, queryIssue])
    expect(
      nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.KnowledgeRetrieval)),
    ).toEqual([queryIssue, { level: 'error', field: 'dataset_ids', message: '知识库 不能为空' }])
    expect(nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.DocExtractor))).toEqual([
      { level: 'error', field: 'variable_selector', message: '请选择文件变量' },
    ])
    expect(nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.ListFilter))).toEqual([
      { level: 'error', field: 'variable', message: '请选择列表变量' },
    ])
    expect(nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.End))).toEqual([
      { level: 'error', field: 'outputs', message: '请设置输出变量' },
    ])
    expect(nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.Answer))).toEqual([
      { level: 'error', field: 'answer', message: '请填写回复内容' },
    ])
    expect(
      nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.VariableAggregator)),
    ).toEqual([{ level: 'error', field: 'variables', message: '请选择要聚合的变量' }])
    expect(nodeRegistry.validateNode(nodeRegistry.defaultDataOf(BlockEnum.Assigner))).toEqual([
      { level: 'error', field: 'items', message: '请设置赋值' },
    ])

    const template = nodeRegistry.defaultDataOf(BlockEnum.TemplateTransform)
    expect(nodeRegistry.validateNode(template)).toEqual([])
    expect(nodeRegistry.validateNode({ ...template, template: '   ' })).toEqual([
      { level: 'error', field: 'template', message: '请填写模板' },
    ])

    const human = nodeRegistry.defaultDataOf(BlockEnum.HumanInput)
    expect(nodeRegistry.validateNode(human)).toEqual([])
    expect(nodeRegistry.validateNode({ ...human, inputs: [] })).toEqual([
      { level: 'error', field: 'inputs', message: '请设置表单项' },
    ])

    const loop = nodeRegistry.defaultDataOf(BlockEnum.Loop)
    expect(nodeRegistry.validateNode(loop)).toEqual([])
    expect(nodeRegistry.validateNode({ ...loop, loop_count: 0 })).toEqual([
      { level: 'error', field: 'loop_count', message: '请设置至少 1 次的循环次数' },
    ])
    expect(
      nodeRegistry.validateNode({
        ...loop,
        break_conditions: [
          { id: 'c1', variable_selector: [], comparison_operator: 'is', value: '' },
        ],
      }),
    ).toEqual([{ level: 'error', field: 'break_conditions', message: '退出条件不完整' }])
    expect(
      nodeRegistry.validateNode({
        ...loop,
        break_conditions: [
          {
            id: 'c1',
            variable_selector: ['start-1', 'query'],
            comparison_operator: 'is',
            value: 'done',
          },
        ],
      }),
    ).toEqual([])
  })
})
