import { type Ref } from 'vue'
import { toRefs } from 'vue'
import {
  useWorkflowMetaStore,
  type WorkflowMetaStore,
} from '@mg/worker-flow-editor/stores/workflow-meta/index'
import { AppMode } from '@mg/worker-flow-core/types/workflow'

/**
 * 文档元数据：应用名 + Workflow/Chatflow 模式。
 * 与 DSL 的 name / mode 同源；顶栏左区（名输入 + 模式切换）走此门面。
 */
export function useWorkflowMeta(meta?: WorkflowMetaStore) {
  const store = meta ?? useWorkflowMetaStore()
  const { appName, appMode } = toRefs(store)

  return {
    appName: appName as Ref<string>,
    setAppName: (name: string) => store.setAppName(name),
    appMode: appMode as Ref<AppMode>,
    setAppMode: (mode: AppMode) => store.setAppMode(mode),
  }
}

export { AppMode }
