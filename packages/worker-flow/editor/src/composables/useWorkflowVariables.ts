import { computed, type Ref } from 'vue'
import { toRefs } from 'vue'
import {
  useUiStore,
  type VariablesMode,
  type UiStore,
} from '@mg/worker-flow-editor/stores/ui/index'
import {
  useWorkflowMetaStore,
  type WorkflowMetaStore,
} from '@mg/worker-flow-editor/stores/workflow-meta/index'
import { AppMode } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowVariable } from '@mg/worker-flow-core/types/workflow'

export type { VariablesMode }

/**
 * 变量：内建 dock 面板开关 + env/conversation 文档数据。
 * VariablesPanel UI 仍属画布 chrome，本 hook 只暴露能力。
 */
export function useWorkflowVariables(ui?: UiStore, meta?: WorkflowMetaStore) {
  const uiStore = ui ?? useUiStore()
  const metaStore = meta ?? useWorkflowMetaStore()
  const { variablesOpen, variablesMode } = toRefs(uiStore)
  const { environmentVariables, conversationVariables, appMode } = toRefs(metaStore)

  const conversationEnabled = computed(() => appMode.value === AppMode.AdvancedChat)

  function resolveMode(mode: VariablesMode): VariablesMode {
    if (mode === 'conversation' && !conversationEnabled.value) return 'env'
    return mode
  }

  function setOpen(open: boolean) {
    uiStore.setVariablesOpen(open)
  }

  function toggle() {
    uiStore.toggleVariablesOpen()
  }

  function setMode(mode: VariablesMode) {
    uiStore.setVariablesMode(resolveMode(mode))
  }

  /** 对齐 Dify：只开不关；同 mode 再点仍打开。 */
  function openMode(mode: VariablesMode) {
    uiStore.openVariablesMode(resolveMode(mode))
  }

  return {
    open: variablesOpen as Ref<boolean>,
    mode: variablesMode as Ref<VariablesMode>,
    setOpen,
    setMode,
    openMode,
    toggle,
    environmentVariables,
    conversationVariables,
    setEnvironmentVariables: (next: WorkflowVariable[]) => metaStore.setEnvironmentVariables(next),
    setConversationVariables: (next: WorkflowVariable[]) =>
      metaStore.setConversationVariables(next),
    conversationEnabled,
  }
}
