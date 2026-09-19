/* eslint-disable vue/one-component-per-file */
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import { WorkflowConfigProvider, useWorkflowTheme } from '@mg/worker-flow-editor'

const ThemeToggler = defineComponent({
  setup() {
    const { setTheme, isDark } = useWorkflowTheme()
    return { setTheme, isDark }
  },
  template:
    '<button class="toggler" :class="{ dark: isDark }" @click="setTheme(\'dark\')">dark</button>',
})

describe('WorkflowConfigProvider v-model:theme', () => {
  it('子组件 setTheme 会 emit update:theme 并给根加 .dark', async () => {
    const wrapper = mount(WorkflowConfigProvider, {
      props: { theme: 'light' },
      slots: { default: ThemeToggler },
    })

    const child = wrapper.findComponent(ThemeToggler)
    child.vm.setTheme('dark')
    await nextTick()

    expect(wrapper.emitted('update:theme')).toHaveLength(1)
    expect(wrapper.emitted('update:theme')![0]).toEqual(['dark'])
    expect(wrapper.find('.wf-config-provider').classes()).toContain('dark')
  })

  it('受控 prop 变化会同步到根 class，不触发反向 emit', async () => {
    const wrapper = mount(WorkflowConfigProvider, {
      props: { theme: 'light' },
      slots: { default: ThemeToggler },
    })

    await wrapper.setProps({ theme: 'dark' })
    await nextTick()

    expect(wrapper.find('.wf-config-provider').classes()).toContain('dark')
    expect(wrapper.emitted('update:theme')).toBeUndefined()
  })

  it('report / redactSecrets 是运行时 prop，不会被编译器丢掉', () => {
    const report = () => undefined
    const wrapper = mount(WorkflowConfigProvider, {
      props: { report, redactSecrets: true },
    })
    expect(wrapper.props('report')).toBe(report)
    expect(wrapper.props('redactSecrets')).toBe(true)
  })

  it('两个 Provider 主题互不干扰', async () => {
    const TwoEditors = defineComponent({
      components: { WorkflowConfigProvider, ThemeToggler },
      template: `
        <div class="two-editors">
          <WorkflowConfigProvider theme="light" class="editor-a">
            <ThemeToggler />
          </WorkflowConfigProvider>
          <WorkflowConfigProvider theme="light" class="editor-b">
            <ThemeToggler />
          </WorkflowConfigProvider>
        </div>
      `,
    })

    const wrapper = mount(TwoEditors)
    const togglers = wrapper.findAllComponents(ThemeToggler)
    expect(togglers.length).toBe(2)

    togglers[0]!.vm.setTheme('dark')
    await nextTick()

    expect(wrapper.find('.editor-a').classes()).toContain('dark')
    expect(wrapper.find('.editor-b').classes()).not.toContain('dark')
  })
})
