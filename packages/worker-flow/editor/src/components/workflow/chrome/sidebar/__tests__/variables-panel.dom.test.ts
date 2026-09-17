import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { AppMode } from '@mg/worker-flow-editor/composables/useWorkflowMeta'
import { VarType } from '@mg/worker-flow-core/types/workflow'
import VariablesPanel from '../VariablesPanel.vue'

let useWorkflowMeta: ReturnType<typeof withEditorStores>['use']['useWorkflowMeta']
let useWorkflowVariables: ReturnType<typeof withEditorStores>['use']['useWorkflowVariables']
let mountWith: ReturnType<typeof withEditorStores>['use']['mountWith']

describe('VariablesPanel 分 mode', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowMeta,
      useWorkflowVariables,
      mountWith,
      dispose: disposeStores,
    } = withEditorStores().use)
  })
  afterEach(() => disposeStores?.())

  it('system mode 只读列表不含 query/files', async () => {
    const vars = useWorkflowVariables()
    vars.openMode('system')
    const wrapper = mountWith(VariablesPanel)
    await flushPromises()
    expect(wrapper.find('[data-variables-mode="system"]').exists()).toBe(true)
    expect(wrapper.find('[data-system-variables-pane]').exists()).toBe(true)
    const text = wrapper.text()
    expect(text).toContain('sys.user_id')
    expect(text).toContain('sys.timestamp')
    expect(text).not.toContain('sys.query')
    expect(text).not.toContain('sys.files')
    wrapper.unmount()
  })

  it('env mode 可添加变量到 meta', async () => {
    const vars = useWorkflowVariables()
    vars.openMode('env')
    const wrapper = mountWith(VariablesPanel)
    await flushPromises()
    expect(wrapper.find('[data-env-variables-pane]').exists()).toBe(true)
    vars.setEnvironmentVariables([
      { id: 'e1', name: 'API_KEY', value: 'x', value_type: VarType.string },
    ])
    await flushPromises()
    expect(wrapper.text()).toContain('API_KEY')
    wrapper.unmount()
  })

  it('chat 下 system 含 conversation_id 不含 timestamp', async () => {
    useWorkflowMeta().setAppMode(AppMode.AdvancedChat)
    const vars = useWorkflowVariables()
    vars.openMode('system')
    const wrapper = mountWith(VariablesPanel)
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('sys.conversation_id')
    expect(text).toContain('sys.dialogue_count')
    expect(text).not.toContain('sys.timestamp')
    wrapper.unmount()
  })
})
