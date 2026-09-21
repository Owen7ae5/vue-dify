import { effectScope, type Component } from 'vue'
import { mount as vueMount, type ComponentMountingOptions, type VueWrapper } from '@vue/test-utils'
import { GRAPH_ACTIONS_KEY } from '@mg/worker-flow-core/domain/ports'
import { LAYER_CONFIG_KEY } from '@mg/worker-flow-nodes/ui/surface/index'
import {
  createEditorPorts,
  type EditorPorts,
} from '@mg/worker-flow-editor/composables/createEditorPorts'
import { useWorkflowMeta } from '@mg/worker-flow-editor/composables/useWorkflowMeta'
import { useWorkflowHotkeys } from '@mg/worker-flow-editor/composables/useWorkflowHotkeys'
import { useWorkflowVariables } from '@mg/worker-flow-editor/composables/useWorkflowVariables'
import { useWorkflowValidation } from '@mg/worker-flow-editor/composables/useWorkflowValidation'
import { productionNodeRules, WORKFLOW_OPTION_HOST_KEY } from '@mg/worker-flow-nodes'
import {
  createEditorEnvironment,
  EDITOR_STORE_KEYS,
  type EditorEnvironment,
  type EditorEnvironmentOptions,
} from '@mg/worker-flow-editor/stores/create-editor-environment'

export type EditorTestProvides = Record<symbol, unknown>

type TestStoreConsumer = {
  useThemeStore: () => EditorEnvironment['theme']
  useWorkflowStore: () => EditorEnvironment['workflow']
  useWorkflowMetaStore: () => EditorEnvironment['workflowMeta']
  useCanvasStore: () => EditorEnvironment['canvas']
  useUiStore: () => EditorEnvironment['ui']
  useHistoryStore: () => EditorEnvironment['history']
  useValidationStore: () => EditorEnvironment['validation']
  useImageExportStore: () => EditorEnvironment['imageExport']
  useGraphActions: () => EditorPorts[typeof GRAPH_ACTIONS_KEY]
  useWorkflowMeta: () => ReturnType<typeof useWorkflowMeta>
  useWorkflowHotkeys: () => ReturnType<typeof useWorkflowHotkeys>
  useWorkflowVariables: () => ReturnType<typeof useWorkflowVariables>
  useWorkflowValidation: () => ReturnType<typeof useWorkflowValidation>
  mountWith: (
    component: unknown,
    options?: Record<string, unknown>,
  ) => VueWrapper<Record<string, unknown>>
  dispose: () => void
}

/**
 * 测试用：直接 create 各域 store 并返回 inject 兼容的 consumer 函数。
 * 同时返回 mountWith，供 DOM 测试挂载组件时使用。
 */
export function withEditorStores<T>(
  factory?: () => T,
  options: EditorEnvironmentOptions = {},
): {
  result: T | undefined
  stores: EditorEnvironment
  provides: EditorTestProvides
  use: TestStoreConsumer
  dispose: () => void
} {
  const scope = effectScope(true)
  const stores = scope.run(() =>
    createEditorEnvironment({
      rules: options.rules ?? productionNodeRules,
      report: options.report,
      redactSecrets: options.redactSecrets,
    }),
  )
  if (!stores) throw new Error('effectScope already stopped')
  const ports = createEditorPorts(stores)

  const storeProvides: Record<symbol, unknown> = {}
  for (const [name, key] of Object.entries(EDITOR_STORE_KEYS)) {
    storeProvides[key] = stores[name as keyof EditorEnvironment]
  }

  const provides: EditorTestProvides = {
    ...storeProvides,
    ...ports,
    [LAYER_CONFIG_KEY]: { teleported: false },
    [WORKFLOW_OPTION_HOST_KEY]: {},
  }

  const graphActions = ports[GRAPH_ACTIONS_KEY]

  function mountWith(
    component: unknown,
    options: Record<string, unknown> = {},
  ): VueWrapper<Record<string, unknown>> {
    const { attachTo, ...rest } = options
    const mergedProvide = { ...provides }
    const existingGlobal = (rest.global as Record<string, unknown> | undefined) ?? {}
    const existingProvide = (existingGlobal.provide as Record<string, unknown> | undefined) ?? {}
    for (const k of Object.keys(existingProvide)) {
      ;(mergedProvide as Record<string, unknown>)[k] = existingProvide[k]!
    }
    delete (rest as Record<string, unknown>).global
    return vueMount(
      component as Component,
      {
        ...rest,
        global: { ...existingGlobal, provide: mergedProvide },
        attachTo: (attachTo as Element | string | undefined) ?? document.body,
      } as unknown as ComponentMountingOptions<Component, Record<string, unknown>>,
    ) as VueWrapper<Record<string, unknown>>
  }

  const use: TestStoreConsumer = {
    useThemeStore: () => stores.theme,
    useWorkflowStore: () => stores.workflow,
    useWorkflowMetaStore: () => stores.workflowMeta,
    useCanvasStore: () => stores.canvas,
    useUiStore: () => stores.ui,
    useHistoryStore: () => stores.history,
    useValidationStore: () => stores.validation,
    useImageExportStore: () => stores.imageExport,
    useGraphActions: () => graphActions,
    useWorkflowMeta: () => useWorkflowMeta(stores.workflowMeta),
    useWorkflowHotkeys: () => useWorkflowHotkeys(stores.ui),
    useWorkflowVariables: () => useWorkflowVariables(stores.ui, stores.workflowMeta),
    useWorkflowValidation: () =>
      useWorkflowValidation(stores.validation, stores.workflow, stores.ui, graphActions),
    mountWith,
    dispose: () => scope.stop(),
  }

  const result = factory?.()
  return {
    result,
    stores,
    provides,
    use,
    dispose: () => scope.stop(),
  }
}
