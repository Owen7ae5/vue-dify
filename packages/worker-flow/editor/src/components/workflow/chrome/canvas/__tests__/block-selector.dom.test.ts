import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withEditorStores>['use']['useCanvasStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let mountWith: ReturnType<typeof withEditorStores>['use']['mountWith']
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import BlockSelector from '../BlockSelector.vue'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

function clickOutside() {
  const outside = document.createElement('button')
  outside.type = 'button'
  document.body.append(outside)
  outside.dispatchEvent(
    new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
  )
  outside.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }),
  )
  outside.remove()
}

/** ElPopover 的 show-after/hide-after=0 仍走 setTimeout，只 flushPromises 看不到开关。 */
async function flushLayer() {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })
  await flushPromises()
}

describe('BlockSelector 接线', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useGraphActions,
      mountWith,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('打开 after 选择器后可搜索，点选会 place', async () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    const before = workflow.nodes.length

    actions.openSelector(start!.id, 'source', { x: 80, y: 80 })
    expect(canvas.selector.open).toBe(true)
    expect(canvas.selector.mode).toBe('after')

    const wrapper = mountWith(BlockSelector)
    await flushPromises()
    expect(wrapper.get('.block-selector__heading').text()).toBe('添加节点')
    expect(wrapper.text()).toContain('LLM')

    await wrapper.get('input').setValue('没有这种节点')
    expect(wrapper.get('.block-selector__empty').text()).toBe('没有匹配的节点')

    await wrapper.get('input').setValue('llm')
    const item = wrapper
      .findAll('button.block-selector__item')
      .find((button) => button.text().includes('LLM'))
    expect(item).toBeTruthy()
    await item!.trigger('click')
    await flushPromises()

    expect(canvas.selector.open).toBe(false)
    expect(workflow.nodes.length).toBe(before + 1)
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.LLM)).toBe(true)
    wrapper.unmount()
  })

  it('空白处选择器列出触发器与手册新节点', async () => {
    const actions = useGraphActions()
    actions.openPaneSelector({ x: 80, y: 80, flowX: 80, flowY: 80 })
    const wrapper = mountWith(BlockSelector)
    await flushPromises()

    const text = wrapper.text()
    expect(text).toContain('开始')
    expect(text).toContain('Webhook 触发')
    expect(text).toContain('定时触发')
    expect(text).toContain('插件触发')
    expect(text).toContain('数据源')
    expect(text).toContain('问题理解')
    expect(text).toContain('Agent v2')
    expect(text).toContain('知识入库')
    expect(text).not.toContain('开始占位')
    wrapper.unmount()
  })

  it('悬停条目会显示右侧描述 tip', async () => {
    const actions = useGraphActions()
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    actions.openSelector(start!.id, 'source', { x: 80, y: 80 })
    const wrapper = mountWith(BlockSelector, { attachTo: document.body })
    await flushPromises()

    const item = wrapper
      .findAll('button.block-selector__item')
      .find((button) => button.text().includes('LLM'))
    expect(item).toBeTruthy()
    expect(wrapper.find('.block-selector__tip').exists()).toBe(false)

    await item!.trigger('mouseenter')
    await flushLayer()

    const tip = document.body.querySelector('.block-selector__tip')
    expect(tip).toBeTruthy()
    expect(tip!.textContent).toContain('LLM')
    expect(
      (tip!.querySelector('.block-selector__tip-desc')?.textContent ?? '').length,
    ).toBeGreaterThan(0)
    wrapper.unmount()
  })

  it('点在说明浮层上不会关掉选择器', async () => {
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    actions.openSelector(start!.id, 'source', { x: 80, y: 80 })
    const wrapper = mountWith(BlockSelector, { attachTo: document.body })
    await flushPromises()

    const item = wrapper
      .findAll('button.block-selector__item')
      .find((button) => button.text().includes('LLM'))
    expect(item).toBeTruthy()
    await item!.trigger('mouseenter')
    await flushLayer()

    const tip = document.body.querySelector('.block-selector__tip')
    expect(tip).toBeTruthy()
    expect(tip!.closest('.block-selector')).toBeTruthy()
    tip!.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
    )
    await flushLayer()

    expect(canvas.selector.open).toBe(true)
    wrapper.unmount()
  })

  it('在选择器外 pointerdown 会关闭', async () => {
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    actions.openSelector(start!.id, 'source', { x: 80, y: 80 })
    const wrapper = mountWith(BlockSelector, { attachTo: document.body })
    await flushPromises()
    expect(canvas.selector.open).toBe(true)
    expect(wrapper.find('.block-selector__heading').exists()).toBe(true)

    clickOutside()
    await flushLayer()

    expect(canvas.selector.open).toBe(false)
    wrapper.unmount()
  })
})
