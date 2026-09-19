import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { WORKFLOW_HOST_KEY, provideWorkflowHost, useWorkflowHost } from '@mg/worker-flow-nodes'

/* eslint-disable vue/one-component-per-file -- 隔离树夹具 */
describe('workflow host per-tree isolation', () => {
  it('两棵树 inject 到各自的 host，互不串', () => {
    const Child = defineComponent({
      setup() {
        const host = useWorkflowHost()
        return () => h('span', host.listTools ? 'has-tools' : 'empty')
      },
    })

    const TreeA = defineComponent({
      setup() {
        provideWorkflowHost({
          listTools: () => Promise.resolve([{ label: 'A', value: 'a' }]),
        })
        return () => h(Child)
      },
    })
    const TreeB = defineComponent({
      setup() {
        provideWorkflowHost({})
        return () => h(Child)
      },
    })

    expect(WORKFLOW_HOST_KEY).toBe(Symbol.for('mg.wf.WorkflowHost'))
    const a = mount(TreeA)
    const b = mount(TreeB)
    expect(a.text()).toBe('has-tools')
    expect(b.text()).toBe('empty')
    a.unmount()
    b.unmount()
  })

  it('未注入即抛，空 {} 不再静默空白', () => {
    const Orphan = defineComponent({
      setup() {
        expect(() => useWorkflowHost()).toThrow('WorkflowHost 未注入')
        return () => h('span')
      },
    })
    mount(Orphan)
  })
})
