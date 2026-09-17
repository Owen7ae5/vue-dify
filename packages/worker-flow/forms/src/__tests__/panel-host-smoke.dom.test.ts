import { computed, defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import FormRenderer from '../components/FormRenderer.vue'
import { providePanelHost, type PanelHost } from '../host'
import type { FormSchema } from '../schema'

/**
 * 无 editor / 无 Pinia：只 provide PanelHost 即可驱动 FormRenderer。
 */
describe('forms 可复用（无 editor store）', () => {
  it('provide PanelHost 后改字段只走 commit', async () => {
    const model = ref<Record<string, unknown>>({ answer: 'hi', count: 1 })
    const patches: Array<Record<string, unknown>> = []

    const schema: FormSchema = {
      type: 'answer',
      fields: [
        { name: 'answer', label: '回复', type: 'textarea', placeholder: '回复内容' },
        { name: 'count', label: '次数', type: 'number' },
      ],
    }

    const host: PanelHost = {
      nodeId: ref('n1'),
      data: model,
      graph: computed(() => ({ nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } })),
      commit(patch) {
        patches.push(patch)
        model.value = { ...model.value, ...patch }
      },
      issuesOfField: () => [],
    }

    const Root = defineComponent({
      setup() {
        providePanelHost(host)
        return () =>
          h(FormRenderer, {
            schema,
            modelValue: model.value,
            'onUpdate:modelValue': (v: Record<string, unknown>) => {
              model.value = v
            },
            onChange: (v: Record<string, unknown>) => host.commit(v),
          })
      },
    })

    const wrapper = mount(Root)
    expect(wrapper.find('textarea').element).toMatchObject({ value: 'hi' })
    await wrapper.find('textarea').setValue('hello')
    expect(patches.at(-1)).toEqual({ answer: 'hello', count: 1 })
    wrapper.unmount()
  })
})
