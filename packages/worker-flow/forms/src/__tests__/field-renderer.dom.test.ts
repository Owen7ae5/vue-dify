import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import FieldRenderer from '../components/FieldRenderer.vue'
import { listRegisteredFields, registerField } from '../fields/registry'
import '../fields/register-builtins'
import { defineComponent, h } from 'vue'
import type { FormFieldSchema } from '../schema'

describe('FieldRenderer / registry', () => {
  it('内置类型已注册', () => {
    mount(FieldRenderer, {
      props: {
        field: { name: 'a', label: 'A', type: 'text' } satisfies FormFieldSchema,
        modelValue: '',
      },
    }).unmount()
    expect(listRegisteredFields()).toEqual(
      expect.arrayContaining([
        'text',
        'textarea',
        'number',
        'select',
        'variable',
        'input-vars',
        'code',
        'json',
      ]),
    )
  })

  it('text + variables 走 VariableInput 而非纯 TextField', () => {
    const wrapper = mount(FieldRenderer, {
      props: {
        field: {
          name: 'answer',
          label: '回复',
          type: 'text',
          variables: true,
        },
        modelValue: 'x',
      },
    })
    expect(wrapper.find('.variable-input').exists()).toBe(true)
    wrapper.unmount()
  })

  it('registerField 可扩展自定义类型', async () => {
    const Custom = defineComponent({
      props: {
        modelValue: { type: [String, Number, Object, Array, Boolean], default: null },
        label: String,
      },
      emits: ['update:modelValue'],
      setup(props, { emit }) {
        return () =>
          h(
            'button',
            {
              class: 'custom-field',
              onClick: () => emit('update:modelValue', 'ok'),
            },
            props.label,
          )
      },
    })
    registerField('custom-test', Custom)
    const w2 = mount(FieldRenderer, {
      props: {
        field: { name: 'c', label: '自定义', type: 'custom-test' } as unknown as FormFieldSchema,
        modelValue: '',
      },
    })
    expect(w2.find('.custom-field').exists()).toBe(true)
    await w2.find('.custom-field').trigger('click')
    expect(w2.emitted('update:modelValue')?.at(-1)?.[0]).toBe('ok')
    w2.unmount()
  })
})
