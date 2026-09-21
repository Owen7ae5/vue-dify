import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '../../stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let mountWith: ReturnType<typeof withEditorStores>['use']['mountWith']
import type { createGraphActions } from '../../composables/useGraphActions'
import type { EditorTestProvides } from '../../stores/__tests__/with-editor-stores'
import { nextTick } from 'vue'
import { BlockEnum, PromptRole } from '@mg/worker-flow-core/types/workflow'
import CodePanel from '@mg/worker-flow-nodes/definitions/code/Panel.vue'
import StartPanel from '@mg/worker-flow-nodes/definitions/start/Panel.vue'
import IterationPanel from '@mg/worker-flow-nodes/definitions/iteration/Panel.vue'
import KnowledgePanel from '@mg/worker-flow-nodes/definitions/knowledge-retrieval/Panel.vue'
import ListOperatorPanel from '@mg/worker-flow-nodes/definitions/list-operator/Panel.vue'
import LlmPanel from '@mg/worker-flow-nodes/definitions/llm/Panel.vue'
import ToolPanel from '@mg/worker-flow-nodes/definitions/tool/Panel.vue'
import StartPlaceholderPanel from '@mg/worker-flow-nodes/definitions/start-placeholder/Panel.vue'
import SchemaDrivenPanel from '@mg/worker-flow-nodes/ui/panels/SchemaDrivenPanel.vue'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { PanelHostHarness } from '../../composables/__tests__/PanelHostHarness'

let graphActions: ReturnType<typeof createGraphActions>
let editorProvides: EditorTestProvides

function mountPanel(panel: Parameters<typeof PanelHostHarness>[0]) {
  return mountWith(PanelHostHarness(panel), { global: { provide: editorProvides } })
}

/**
 * 面板迁移到 `useNodeData<K>()` 后，模板里的字段名由 TS 校验，读错字段会编译失败。
 * 但有两件事编译期看不见，必须靠挂载真实面板来守：
 *
 * 1. 面板声明的服务类型是否与注册一致（`StartPanel` 同时服务 Start 与
 *    StartPlaceholder，漏声明会让面板在占位节点上空白且提交时抛错）；
 * 2. `data` 为 null 时模板是否仍能安全渲染。
 *
 * 只测 composable 覆盖不到第 1 点——那个错误存在于面板文件自身的那一行参数里。
 */

function selectNew(type: BlockEnum) {
  const actions = graphActions
  const workflow = useWorkflowStore()
  actions.addNodeAt(type, { x: 400, y: 180 })
  const node = workflow.nodes.find((item) => item.data.type === type)
  expect(node).toBeTruthy()
  actions.selectNode(node!.id)
  return node!
}

describe('面板与 catalog 注册的一致性', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    const ctx = withEditorStores()
    ;({
      useWorkflowStore,
      useUiStore,
      useGraphActions,
      mountWith,
      dispose: disposeStores,
    } = ctx.use)
    graphActions = useGraphActions()
    editorProvides = ctx.provides
    graphActions.importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('StartPlaceholder 面板渲染输入变量并能删除', async () => {
    const actions = graphActions
    const workflow = useWorkflowStore()
    actions.importYaml(`version: 0.7.0
kind: app
app:
  name: t
  mode: workflow
  description: ''
  icon: 🤖
  icon_type: emoji
  icon_background: '#FFEAD5'
workflow:
  version: '0.1'
  graph:
    nodes:
      - id: 'ph-1'
        type: custom
        data:
          type: start-placeholder
          title: 开始
          desc: ''
          variables:
            - variable: query
              label: Query
              type: paragraph
              required: true
        position:
          x: 80
          y: 80
    edges: []
`)
    const node = workflow.nodes.find((item) => item.data.type === BlockEnum.StartPlaceholder)
    expect(node).toBeTruthy()
    actions.selectNode(node!.id)
    const wrapper = mountPanel(StartPlaceholderPanel)
    await nextTick()

    expect(wrapper.find('.panel-field__title').text()).toBe('输入变量')
    expect(wrapper.findAll('.panel-input-var-item')).toHaveLength(1)

    await wrapper.find('[aria-label="删除"]').trigger('click')
    const after = workflow.nodes.find((item) => item.id === node!.id)?.data
    expect(after && 'variables' in after ? after.variables : null).toHaveLength(0)
  })

  it('SchemaDrivenPanel 渲染 TriggerSchedule 并写回', async () => {
    selectNew(BlockEnum.TriggerSchedule)
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const wrapper = mountPanel(SchemaDrivenPanel)
    const cron = wrapper
      .findAll('input')
      .find((el) => el.element.getAttribute('placeholder') === '30 8 * * 1-5')
    expect(cron).toBeTruthy()
    await cron!.setValue('0 9 * * *')
    const data = workflow.nodes.find((item) => item.id === ui.selectedNodeId!)?.data
    expect(data && 'cron_expression' in data ? data.cron_expression : null).toBe('0 9 * * *')
    wrapper.unmount()
  })

  it('单字段面板把节点数据渲染进输入框', async () => {
    selectNew(BlockEnum.ListFilter)
    const actions = graphActions
    const ui = useUiStore()
    actions.updateNodeData(
      ui.selectedNodeId!,
      { limit: { enabled: true, size: 7 } },
      BlockEnum.ListFilter,
    )

    const wrapper = mountPanel(ListOperatorPanel)
    await nextTick()

    expect(wrapper.find<HTMLInputElement>('input[type="number"]').element.value).toBe('7')
  })

  it('选中节点类型与面板不匹配时渲染为空而不报错', () => {
    selectNew(BlockEnum.ListFilter)

    // Iteration 面板拿到的是 list-filter 节点，data 为 null
    const wrapper = mountPanel(IterationPanel)
    expect(wrapper.text()).toContain('输入数组')
    expect(
      wrapper.findAllComponents({ name: 'ElSelect' }).every((item) => !item.props('modelValue')),
    ).toBe(true)
  })

  it('无选中节点时面板整体不渲染', () => {
    graphActions.selectNode(null)
    expect(mountPanel(SchemaDrivenPanel).find('textarea').exists()).toBe(false)
  })

  /**
   * 批 2 迁移把 `list()` 的 create() 里取长度的来源从 `store.selectedFields.X` 换成了
   * `data.value?.X`。命名依赖这个长度，所以要验证连续添加确实递增而不是恒为 1。
   */
  it('CodePanel 渲染字段并按已有数量给新变量命名', async () => {
    selectNew(BlockEnum.Code)
    const ui = useUiStore()
    graphActions.updateNodeData(
      ui.selectedNodeId!,
      { code: 'print(1)', code_language: 'javascript' },
      BlockEnum.Code,
    )

    const wrapper = mountPanel(CodePanel)
    await nextTick()
    expect(wrapper.find<HTMLTextAreaElement>('textarea').element.value).toBe('print(1)')
    expect(wrapper.find('.panel-type-selector__label').text()).toBe('JavaScript')

    const before = wrapper.findAll('.panel-var-list__row').length
    await wrapper.find('[aria-label="添加输入变量"]').trigger('click')
    await wrapper.find('[aria-label="添加输入变量"]').trigger('click')

    const names = wrapper
      .findAll<HTMLInputElement>('.panel-var-list__name input')
      .map((el) => el.element.value)
    expect(names).toHaveLength(before + 2)
    expect(names.slice(-2)).toEqual([`arg${before + 1}`, `arg${before + 2}`])
  })

  it('StartPanel 显示输入变量卡片与 sys.files 只读条目', async () => {
    const node = useWorkflowStore().nodes.find((item) => item.data.type === BlockEnum.Start)!
    graphActions.selectNode(node.id)
    const wrapper = mountPanel(StartPanel)
    await nextTick()

    const rows = wrapper.findAll('.panel-input-var-item')
    const before = rows.length
    expect(rows.some((row) => row.text().includes('query'))).toBe(true)
    const sysRow = rows.find((row) => row.text().includes('sys.files'))
    expect(sysRow).toBeTruthy()
    expect(sysRow!.text()).toContain('LEGACY')

    await wrapper.findAll('[aria-label="删除"]')[0]!.trigger('click')
    const data = useWorkflowStore().nodes.find((item) => item.id === node.id)?.data
    // sys.* 是只读条目，可删的只有用户变量卡片
    expect(data && 'variables' in data ? data.variables : []).toHaveLength(before - 2)
    wrapper.unmount()
  })

  /**
   * 批 3 的两个面板不是纯字段读取：LlmPanel 要把 `prompt_template` 的三种形状
   * 归一化，且 `model` 整体提交时必须带齐未编辑的字段；ToolPanel 读的是
   * `tool_parameters` 字典，要在「数组视图」与「字典存储」之间往返。
   * 这两处的搬移不是机械替换，需要断言行为而非渲染结果。
   */
  it('LlmPanel 归一化 prompt_template 的三种形状', async () => {
    const node = selectNew(BlockEnum.LLM)
    const actions = graphActions
    const read = () => mountPanel(LlmPanel).find<HTMLTextAreaElement>('textarea').element.value

    actions.updateNodeData(node.id, { prompt_template: undefined }, BlockEnum.LLM)
    await nextTick()
    expect(read(), '缺失时回落到空串').toBe('')

    actions.updateNodeData(node.id, { prompt_template: { role: PromptRole.user, text: '单个' } }, BlockEnum.LLM) // prettier-ignore
    await nextTick()
    expect(read(), '单个对象被包成数组').toBe('单个')

    actions.updateNodeData(node.id, { prompt_template: [{ role: PromptRole.system, text: '数组' }] }, BlockEnum.LLM) // prettier-ignore
    await nextTick()
    expect(read(), '数组取第一项').toBe('数组')
  })

  it('LlmPanel 改 provider 不会擦掉 model 的其余字段', async () => {
    const node = selectNew(BlockEnum.LLM)
    const ui = useUiStore()
    graphActions.updateNodeData(
      node.id,
      {
        model: {
          provider: 'openai',
          name: 'gpt-4o-mini',
          mode: 'completion',
          completion_params: { temperature: 0.2 },
        },
      },
      BlockEnum.LLM,
    )

    const wrapper = mountPanel(LlmPanel)
    await nextTick()
    await wrapper.findAll<HTMLInputElement>('input')[0]!.setValue('azure_openai')

    const data = ui.selectedNode?.data
    expect(data && 'model' in data ? data.model : null).toEqual({
      provider: 'azure_openai',
      name: 'gpt-4o-mini',
      mode: 'completion',
      completion_params: { temperature: 0.2 },
    })
  })

  it('ToolPanel 在数组视图与字典存储之间往返', async () => {
    selectNew(BlockEnum.Tool)
    const ui = useUiStore()
    const readParams = () => {
      const data = ui.selectedNode?.data
      return data && 'tool_parameters' in data ? data.tool_parameters : null
    }

    const wrapper = mountPanel(ToolPanel)
    await wrapper.find('[aria-label="添加参数"]').trigger('click')
    expect(readParams()).toEqual({ arg1: { type: 'mixed', value: '' } })

    await wrapper.findAll<HTMLInputElement>('.tool-panel__card input')[1]!.setValue('hello')
    expect(readParams()).toEqual({ arg1: { type: 'mixed', value: 'hello' } })

    // 改名要搬走整条记录，而不是留下旧键
    await wrapper.findAll<HTMLInputElement>('.tool-panel__card input')[0]!.setValue('renamed')
    expect(readParams()).toEqual({ renamed: { type: 'mixed', value: 'hello' } })

    await wrapper.find('button.tool-panel__danger').trigger('click')
    expect(readParams()).toEqual({})
  })

  it('LlmPanel 在模型未选时显示字段级错误，补全后消失', async () => {
    const node = selectNew(BlockEnum.LLM)
    const wrapper = mountPanel(LlmPanel)
    await nextTick()

    expect(wrapper.get('.field-issue--error').text()).toBe('请选择模型')

    graphActions.updateNodeData(
      node.id,
      {
        model: {
          provider: 'openai',
          name: 'gpt-4o-mini',
          mode: 'chat',
          completion_params: { temperature: 0.7 },
        },
      },
      BlockEnum.LLM,
    )
    await nextTick()

    expect(wrapper.find('.field-issue').exists()).toBe(false)
  })

  it('KnowledgePanel 的字符串列表可增可改', async () => {
    selectNew(BlockEnum.KnowledgeRetrieval)
    const ui = useUiStore()
    const wrapper = mountPanel(KnowledgePanel)

    await wrapper.find('[aria-label="添加知识库"]').trigger('click')
    const input = wrapper.find<HTMLInputElement>('.knowledge-retrieval-panel__card input')
    expect(input.element.value).toBe('dataset_1')

    await input.setValue('kb-42')
    const data = ui.selectedNode?.data
    expect(data && 'dataset_ids' in data ? data.dataset_ids : null).toEqual(['kb-42'])
  })
})
