import saveAs from 'file-saver'
import {
  useGraphActions,
  type EditorGraphActions,
} from '@mg/worker-flow-editor/composables/useGraphActions'
import type { WorkflowDslApi } from '../host/editor-surface'
import {
  useWorkflowMetaStore,
  type WorkflowMetaStore,
} from '@mg/worker-flow-editor/stores/workflow-meta/index'

/** 文档 DSL：导入 / 导出 / 下载。与截图导出分域，勿合并。 */
export function useWorkflowDsl(
  actions?: EditorGraphActions,
  meta?: WorkflowMetaStore,
): WorkflowDslApi {
  const _actions = actions ?? useGraphActions()
  const _meta = meta ?? useWorkflowMetaStore()

  function importDsl(source: string) {
    return _actions.importYaml(source)
  }

  function exportDsl() {
    return _actions.exportYaml()
  }

  function downloadDsl(filename?: string) {
    if (filename == null) {
      _actions.exportFile()
      return
    }
    const blob = new Blob([exportDsl()], { type: 'text/yaml;charset=utf-8' })
    saveAs(blob, filename || `${_meta.appName || 'workflow'}.yml`)
  }

  return { importDsl, exportDsl, downloadDsl }
}
