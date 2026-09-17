import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { AppMode } from '@mg/worker-flow-editor/composables/useWorkflowMeta'
import { VarType } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let useWorkflowMeta: ReturnType<typeof withEditorStores>['use']['useWorkflowMeta']
let useWorkflowHotkeys: ReturnType<typeof withEditorStores>['use']['useWorkflowHotkeys']
let useWorkflowVariables: ReturnType<typeof withEditorStores>['use']['useWorkflowVariables']
let useWorkflowValidation: ReturnType<typeof withEditorStores>['use']['useWorkflowValidation']

describe('会话分域门面', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useGraphActions,
      useWorkflowMeta,
      useWorkflowHotkeys,
      useWorkflowVariables,
      useWorkflowValidation,
      dispose: disposeStores,
    } = withEditorStores().use)
  })
  afterEach(() => disposeStores?.())

  it('useWorkflowMeta 读写名与模式', () => {
    const meta = useWorkflowMeta()
    meta.setAppName('客服分流')
    expect(meta.appName.value).toBe('客服分流')
    meta.setAppMode(AppMode.AdvancedChat)
    expect(meta.appMode.value).toBe(AppMode.AdvancedChat)
  })

  it('useWorkflowHotkeys 挂起映射 shortcutsOpen', () => {
    const keys = useWorkflowHotkeys()
    expect(keys.suspended.value).toBe(false)
    keys.suspend()
    expect(keys.suspended.value).toBe(true)
    expect(keys.helpItems.value.length).toBeGreaterThan(0)
    keys.resume()
    expect(keys.suspended.value).toBe(false)
  })

  it('useWorkflowVariables 开关 dock 并读写 env', () => {
    const vars = useWorkflowVariables()
    expect(vars.open.value).toBe(false)
    vars.setOpen(true)
    expect(vars.open.value).toBe(true)
    vars.setEnvironmentVariables([{ id: 'e1', name: 'K', value: '1', value_type: VarType.string }])
    expect(vars.environmentVariables.value).toHaveLength(1)
    expect(vars.conversationEnabled.value).toBe(false)
  })

  it('openMode 只开不关且互斥切 mode', () => {
    const vars = useWorkflowVariables()
    expect(vars.open.value).toBe(false)
    vars.openMode('env')
    expect(vars.open.value).toBe(true)
    expect(vars.mode.value).toBe('env')
    vars.openMode('env')
    expect(vars.open.value).toBe(true)
    vars.openMode('system')
    expect(vars.open.value).toBe(true)
    expect(vars.mode.value).toBe('system')
    vars.setOpen(false)
    expect(vars.open.value).toBe(false)
  })

  it('非 chat 下 openMode(conversation) 回落 env', () => {
    const vars = useWorkflowVariables()
    expect(vars.conversationEnabled.value).toBe(false)
    vars.openMode('conversation')
    expect(vars.mode.value).toBe('env')
    expect(vars.open.value).toBe(true)
  })

  it('Chatflow 下 conversationEnabled', () => {
    const vars = useWorkflowVariables()
    useWorkflowMeta().setAppMode(AppMode.AdvancedChat)
    expect(vars.conversationEnabled.value).toBe(true)
    vars.openMode('conversation')
    expect(vars.mode.value).toBe('conversation')
  })

  it('useWorkflowValidation 在示例图上给出 groups', () => {
    useGraphActions().importYaml(EXAMPLE_DSL)
    const validation = useWorkflowValidation()
    expect(validation.result.value.issues.length).toBeGreaterThanOrEqual(0)
    expect(Array.isArray(validation.groups.value)).toBe(true)
  })
})
