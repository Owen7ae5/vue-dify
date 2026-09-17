import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import FormRenderer from '../components/FormRenderer.vue'
import type { FormSchema } from '../schema'

const schema: FormSchema = {
  type: 'answer',
  fields: [
    { name: 'answer', label: '回复', type: 'textarea', placeholder: '回复内容' },
    { name: 'count', label: '次数', type: 'number' },
  ],
}

describe('FormRenderer', () => {
  it('渲染 schema 字段并把变更交回调用方', async () => {
    const wrapper = mount(FormRenderer, {
      props: { schema, modelValue: { answer: 'hi', count: 1 } },
    })

    expect(wrapper.find('textarea').element.value).toBe('hi')
    await wrapper.find('textarea').setValue('hello')
    expect(wrapper.emitted('change')?.at(-1)?.[0]).toEqual({ answer: 'hello', count: 1 })
  })
})
