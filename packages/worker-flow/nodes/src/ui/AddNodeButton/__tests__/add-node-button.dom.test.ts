import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { defineComponent } from 'vue'
import AddNodeButton from '../../AddNodeButton.vue'
import { EXAMPLE_DSL, withNodeHarness } from '../../test/harness'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'

vi.mock('@vue-flow/core', async (importOriginal) => ({
  ...(await importOriginal()),
  useVueFlow: () => ({ endConnection: vi.fn() }),
}))

/**
 * AddNodeButton 依赖 useVueFlow 取消拖拽连线。组件测试不搭画布，只钉：
 * 点击会 emit 打开选择器的 anchor，且同一次手势的 click 会被 drag 阈值过滤掉。
 */
describe('AddNodeButton 接线', () => {
  let harness: ReturnType<typeof withNodeHarness>

  beforeEach(() => {
    harness = withNodeHarness()
    harness.use.useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => {
    harness.use.dispose()
  })

  function mountButton() {
    const { useGraphActions, useWorkflowStore, useCanvasStore, mountWith } = harness.use
    const actions = useGraphActions()
    const canvas = useCanvasStore()

    const Harness = defineComponent({
      components: { AddNodeButton },
      setup() {
        function onAdd(_event: MouseEvent, anchor: SelectorAnchor, handleId = 'source') {
          const workflow = useWorkflowStore()
          const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
          if (!start) return
          actions.openSelector(start.id, handleId, anchor)
        }
        return { onAdd, canvas }
      },
      template: `
        <div>
          <AddNodeButton @click="onAdd" />
        </div>
      `,
    })

    return mountWith(Harness, { attachTo: document.body })
  }

  it('完整点击后触发 openSelector，选择器保持打开', async () => {
    const canvas = harness.use.useCanvasStore()
    const wrapper = mountButton()
    const button = wrapper.get('.add-node-btn')

    await button.trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
    await button.trigger('pointerup', { button: 0, clientX: 10, clientY: 10 })
    await flushPromises()
    await button.trigger('click', { button: 0, detail: 1, clientX: 10, clientY: 10 })
    await flushPromises()

    expect(canvas.selector.open).toBe(true)
    expect(canvas.selector.mode).toBe('after')
    wrapper.unmount()
  })

  it('拖过阈值的 pointerup 不打开选择器', async () => {
    const canvas = harness.use.useCanvasStore()
    const wrapper = mountButton()
    const button = wrapper.get('.add-node-btn')

    await button.trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
    await button.trigger('pointermove', { button: 0, clientX: 20, clientY: 10 })
    await button.trigger('pointerup', { button: 0, clientX: 20, clientY: 10 })
    await button.trigger('click', { button: 0, detail: 1, clientX: 20, clientY: 10 })
    await flushPromises()

    expect(canvas.selector.open).toBe(false)
    wrapper.unmount()
  })
})
