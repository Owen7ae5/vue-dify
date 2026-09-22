import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { PanelField, PanelTypeSelector, EditorFrame } from '../panel'
import { PanelVarList, PanelOutputVarList, PanelInputVarList, PanelInputVarItem } from '../variable'
import { InputVarType } from '@mg/worker-flow-core/types/workflow'
import type { CodeOutputSchema, InputVar } from '@mg/worker-flow-core/types/workflow'

describe('PanelField', () => {
  it('渲染标题、必填标记与内容插槽', () => {
    const wrapper = mount(PanelField, {
      props: { title: '输入变量', required: true },
      slots: { default: '<div class="inner">body</div>' },
    })
    expect(wrapper.text()).toContain('输入变量')
    expect(wrapper.find('.panel-field__required').exists()).toBe(true)
    expect(wrapper.find('.inner').exists()).toBe(true)
    wrapper.unmount()
  })

  it('supportFold 初始折叠，点击头部展开', async () => {
    const wrapper = mount(PanelField, {
      props: { title: '高级', supportFold: true },
      slots: { default: '<div class="inner">body</div>' },
    })
    expect(wrapper.find('.inner').exists()).toBe(false)
    await wrapper.find('.panel-field__head').trigger('click')
    expect(wrapper.find('.inner').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('PanelTypeSelector', () => {
  it('显示当前选中项的 label', () => {
    const wrapper = mount(PanelTypeSelector, {
      props: {
        modelValue: 'python3',
        options: [
          { value: 'python3', label: 'Python' },
          { value: 'javascript', label: 'JavaScript' },
        ],
      },
    })
    expect(wrapper.find('.panel-type-selector__label').text()).toBe('Python')
    wrapper.unmount()
  })

  it('空值时显示占位文本', () => {
    const wrapper = mount(PanelTypeSelector, {
      props: { modelValue: '', placeholder: '选择类型', options: [] },
    })
    expect(wrapper.find('.panel-type-selector__label').text()).toBe('选择类型')
    wrapper.unmount()
  })
})

describe('PanelVarList', () => {
  it('变量名输入把空格转成下划线并提交', async () => {
    const wrapper = mount(PanelVarList, {
      props: {
        modelValue: [{ variable: '', value_selector: [] }],
      },
    })
    await wrapper.find('.panel-var-list__name input').setValue('my var')
    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted?.at(-1)?.[0]).toEqual([{ variable: 'my_var', value_selector: [] }])
    wrapper.unmount()
  })

  it('删除按钮移除对应行', async () => {
    const wrapper = mount(PanelVarList, {
      props: {
        modelValue: [
          { variable: 'a', value_selector: [] },
          { variable: 'b', value_selector: [] },
        ],
      },
    })
    await wrapper.findAll('.panel-var-list__remove')[0]!.trigger('click')
    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted?.at(-1)?.[0]).toEqual([{ variable: 'b', value_selector: [] }])
    wrapper.unmount()
  })
})

describe('PanelOutputVarList', () => {
  const outputs: CodeOutputSchema = {
    first: { type: 'string' },
    second: { type: 'number' },
    third: { type: 'object' },
  }

  it('按字典插入序渲染行', () => {
    const wrapper = mount(PanelOutputVarList, { props: { modelValue: outputs } })
    const names = wrapper
      .findAll('.panel-output-var-list__name input')
      .map((input) => (input.element as HTMLInputElement).value)
    expect(names).toEqual(['first', 'second', 'third'])
    wrapper.unmount()
  })

  it('改名在相同位置重建字典，保住插入序', async () => {
    const wrapper = mount(PanelOutputVarList, { props: { modelValue: outputs } })
    await wrapper.findAll('.panel-output-var-list__name input')[1]!.setValue('renamed')
    const emitted = wrapper.emitted('update:modelValue')
    const next = emitted?.at(-1)?.[0] as CodeOutputSchema
    expect(Object.keys(next)).toEqual(['first', 'renamed', 'third'])
    expect(next.renamed).toEqual({ type: 'number' })
    wrapper.unmount()
  })

  it('重名改名被拒绝，不产生提交', async () => {
    const wrapper = mount(PanelOutputVarList, { props: { modelValue: outputs } })
    await wrapper.findAll('.panel-output-var-list__name input')[0]!.setValue('second')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    wrapper.unmount()
  })

  it('删除行移除对应键', async () => {
    const wrapper = mount(PanelOutputVarList, { props: { modelValue: outputs } })
    await wrapper.findAll('.panel-output-var-list__remove')[0]!.trigger('click')
    const emitted = wrapper.emitted('update:modelValue')
    expect(Object.keys(emitted?.at(-1)?.[0] as CodeOutputSchema)).toEqual(['second', 'third'])
    wrapper.unmount()
  })
})

describe('PanelInputVarList', () => {
  const items: InputVar[] = [
    { variable: 'query', type: InputVarType.textInput, label: '查询', required: true },
    { variable: 'count', type: InputVarType.number, label: '', required: false },
  ]

  it('渲染变量卡片：名称、required 与类型图标', () => {
    const wrapper = mount(PanelInputVarList, { props: { modelValue: items } })
    const rows = wrapper.findAll('.panel-input-var-item')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('query')
    expect(rows[0]!.text()).toContain('查询')
    expect(rows[0]!.find('.panel-input-var-item__required').exists()).toBe(true)
    expect(rows[1]!.find('.panel-input-var-item__required').exists()).toBe(false)
    wrapper.unmount()
  })

  it('空列表显示占位提示', () => {
    const wrapper = mount(PanelInputVarList, { props: { modelValue: [] } })
    expect(wrapper.find('.panel-input-var-list__empty').exists()).toBe(true)
    wrapper.unmount()
  })

  it('删除提交过滤后的数组', async () => {
    const wrapper = mount(PanelInputVarList, { props: { modelValue: items } })
    const row = wrapper.findAll('.panel-input-var-item')[0]!
    await row.trigger('mouseenter')
    await row.find('[aria-label="删除"]').trigger('click')
    const emitted = wrapper.emitted('update:modelValue')
    expect((emitted?.at(-1)?.[0] as InputVar[]).map((v) => v.variable)).toEqual(['count'])
    wrapper.unmount()
  })

  it('编辑按钮透出行索引', async () => {
    const wrapper = mount(PanelInputVarList, { props: { modelValue: items } })
    const row = wrapper.findAll('.panel-input-var-item')[1]!
    await row.trigger('mouseenter')
    await row.find('[aria-label="编辑"]').trigger('click')
    expect(wrapper.emitted('edit')?.at(-1)).toEqual([1])
    wrapper.unmount()
  })

  it('预览列表默认无悬停、无编辑操作，可手动打开悬停', () => {
    const preview = mount(PanelInputVarList, { props: { modelValue: items, readonly: true } })
    expect(preview.find('[aria-label="编辑"]').exists()).toBe(false)
    expect(preview.find('[aria-label="拖拽排序"]').exists()).toBe(false)
    expect(preview.find('.better-card--shadow-hover').exists()).toBe(false)
    expect(preview.find('.better-card--shadow-never').exists()).toBe(true)
    preview.unmount()

    const hoverable = mount(PanelInputVarList, {
      props: { modelValue: items, readonly: true, hoverable: true },
    })
    expect(hoverable.find('[aria-label="编辑"]').exists()).toBe(false)
    expect(hoverable.find('[aria-label="删除"]').exists()).toBe(false)
    expect(hoverable.find('[aria-label="拖拽排序"]').exists()).toBe(false)
    expect(hoverable.find('.better-card--shadow-hover').exists()).toBe(true)
    hoverable.unmount()
  })
})

describe('PanelInputVarItem', () => {
  const item: InputVar = {
    variable: 'query',
    type: InputVarType.textInput,
    label: '查询',
    required: true,
  }

  it('编辑态开启拖拽、操作和悬停，忽略 hoverable 关闭', () => {
    const wrapper = mount(PanelInputVarItem, { props: { item, hoverable: false } })
    expect(wrapper.find('[aria-label="拖拽排序"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="编辑"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="删除"]').exists()).toBe(true)
    expect(wrapper.find('.better-card--shadow-hover').exists()).toBe(true)
    expect(wrapper.find('.panel-input-var-item.is-readonly').exists()).toBe(false)
    wrapper.unmount()
  })

  it('预览态默认关闭悬停，保留必填与类型', () => {
    const wrapper = mount(PanelInputVarItem, { props: { item, readonly: true } })
    expect(wrapper.find('[aria-label="编辑"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="拖拽排序"]').exists()).toBe(false)
    expect(wrapper.find('.better-card--shadow-never').exists()).toBe(true)
    expect(wrapper.find('.better-card--embedded').exists()).toBe(true)
    expect(wrapper.find('.panel-input-var-item__required').exists()).toBe(true)
    expect(wrapper.find('.input-var-type-icon').exists()).toBe(true)
    wrapper.unmount()
  })

  it('预览态可以手动打开悬停，编辑操作保持关闭', () => {
    const wrapper = mount(PanelInputVarItem, {
      props: { item, readonly: true, hoverable: true },
    })
    expect(wrapper.find('.better-card--shadow-hover').exists()).toBe(true)
    expect(wrapper.find('.panel-input-var-item.is-readonly').exists()).toBe(true)
    expect(wrapper.find('[aria-label="编辑"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="删除"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="拖拽排序"]').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('EditorFrame', () => {
  it('标题槽与等宽编辑区同时渲染', () => {
    const wrapper = mount(EditorFrame, {
      slots: {
        title: '<span class="lang">Python3</span>',
        default: '<textarea class="body">print(1)</textarea>',
      },
    })
    expect(wrapper.find('.editor-frame__ops .lang').text()).toBe('Python3')
    expect(wrapper.find('.editor-frame__body .body').element).toMatchObject({ value: 'print(1)' })
    wrapper.unmount()
  })
})
