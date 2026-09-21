import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withEditorStores>['use']['useCanvasStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let mountWith: ReturnType<typeof withEditorStores>['use']['mountWith']
import { BlockEnum, EditorMode } from '@mg/worker-flow-core/types/workflow'
import NodeInspector from '../NodeInspector.vue'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

async function flushPanel(wrapper: ReturnType<typeof mountWith>) {
  await flushPromises()
  await vi.waitFor(() => {
    expect(wrapper.find('.node-inspector__body .panel-shell').exists()).toBe(true)
  })
}

describe('NodeInspector 接线', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useUiStore,
      useGraphActions,
      mountWith,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('选中 LLM 后面板出现，改标题写入节点', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)

    const wrapper = mountWith(NodeInspector)
    await flushPromises()
    expect(wrapper.find('.node-inspector--open').exists()).toBe(true)

    await wrapper.get('header input').setValue('改过的标题')
    expect(workflow.nodes.find((node) => node.id === llm!.id)?.data.title).toBe('改过的标题')
    expect(ui.panelOpen).toBe(true)
    wrapper.unmount()
  })

  it('取消选中后面板卸掉', async () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)

    const wrapper = mountWith(NodeInspector)
    await flushPanel(wrapper)
    expect(wrapper.get('header input').element).toMatchObject({ value: llm!.data.title })
    expect(wrapper.get('.node-inspector__body .panel-field__title').text()).toBe('模型')

    actions.selectNode(null)
    await flushPromises()
    expect(wrapper.find('header').exists()).toBe(false)
    expect(wrapper.find('.node-inspector--open').exists()).toBe(false)
    wrapper.unmount()
  })

  it('点侧栏关闭会清掉 Click', async () => {
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start, '示例图必须有 Start').toBeTruthy()
    actions.selectNode(start!.id)

    const wrapper = mountWith(NodeInspector)
    await flushPanel(wrapper)
    await wrapper.get('[aria-label="关闭"]').trigger('click')
    expect(canvas.clickedNodeId).toBeNull()
    expect(ui.panelOpen).toBe(false)
    wrapper.unmount()
  })

  it('已选中节点再关面板（右键）时 Click 还在', async () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start, '示例图必须有 Start').toBeTruthy()
    actions.selectNode(start!.id)

    const wrapper = mountWith(NodeInspector)
    await flushPanel(wrapper)
    expect(ui.panelOpen).toBe(true)
    expect(canvas.clickedNodeId).toBe(start!.id)

    actions.selectNode(start!.id, { openPanel: false })
    await flushPromises()

    expect(canvas.clickedNodeId).toBe(start!.id)
    expect(ui.selectedNodeId).toBe(start!.id)
    expect(ui.panelOpen).toBe(false)
    expect(workflow.nodes.find((node) => node.id === start!.id)?.selected).toBe(true)
    expect(wrapper.find('.node-inspector--open').exists()).toBe(false)
    wrapper.unmount()
  })

  it('先选中普通节点再新增注释，侧栏关闭后注释仍是 Click', async () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start, '示例图必须有 Start').toBeTruthy()
    actions.selectNode(start!.id)

    const wrapper = mountWith(NodeInspector)
    await flushPanel(wrapper)
    expect(ui.panelOpen).toBe(true)

    actions.addNoteAt({ x: 80, y: 80 })
    const note = workflow.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    await flushPromises()

    expect(canvas.clickedNodeId).toBe(note!.id)
    expect(ui.selectedNodeId).toBe(note!.id)
    expect(ui.panelOpen).toBe(false)
    expect(note!.selected).toBe(true)
    expect(wrapper.find('.node-inspector--open').exists()).toBe(false)
    wrapper.unmount()
  })

  it('预览模式下节点属性面板只读展示，关闭按钮仍可用', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    ui.setEditorMode(EditorMode.Preview)

    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)

    const wrapper = mountWith(NodeInspector)
    await flushPanel(wrapper)
    expect(wrapper.find('.node-inspector--open').exists()).toBe(true)

    const titleInput = wrapper.get('header input').element as HTMLInputElement
    const descInput = wrapper.get('.node-inspector__desc textarea').element as HTMLTextAreaElement
    const promptTextarea = wrapper.get('.llm-panel textarea').element as HTMLTextAreaElement
    expect(titleInput.disabled).toBe(true)
    expect(descInput.disabled).toBe(true)
    expect(promptTextarea.disabled).toBe(true)

    await wrapper.get('[aria-label="关闭"]').trigger('click')
    expect(ui.panelOpen).toBe(false)
    wrapper.unmount()
  })

  it('anchor 与 note 即使 panelOpen 也不打开侧栏', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    actions.addNodeAt(BlockEnum.Iteration, { x: 480, y: 200 })
    actions.addNoteAt({ x: 80, y: 80 })

    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.IterationStart)
    const note = workflow.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(start).toBeTruthy()
    expect(note).toBeTruthy()

    actions.selectNode(start!.id, { openPanel: true })
    expect(ui.panelOpen).toBe(true)
    const wrapper = mountWith(NodeInspector)
    await flushPromises()
    expect(wrapper.find('.node-inspector--open').exists()).toBe(false)

    actions.selectNode(note!.id, { openPanel: true })
    await flushPromises()
    expect(wrapper.find('.node-inspector--open').exists()).toBe(false)
    wrapper.unmount()
  })
})
