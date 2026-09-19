import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import {
  createEditorEnvironment,
  provideEditorEnvironment,
} from '@mg/worker-flow-editor/stores/create-editor-environment'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'

/* eslint-disable vue/one-component-per-file -- 注入夹具 */
describe('useGraphActions 未注入即抛', () => {
  it('只 provide stores、不 provide ports → 抛', () => {
    const Child = defineComponent({
      setup() {
        expect(() => useGraphActions()).toThrow('GraphActions 未注入')
        return () => h('span')
      },
    })
    const Parent = defineComponent({
      setup() {
        provideEditorEnvironment(createEditorEnvironment())
        return () => h(Child)
      },
    })
    mount(Parent)
  })
})
