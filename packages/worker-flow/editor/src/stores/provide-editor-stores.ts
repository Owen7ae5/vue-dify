import { productionNodeRules } from '@mg/worker-flow-nodes'
import {
  createEditorEnvironment,
  provideEditorEnvironment,
  type EditorEnvironmentOptions,
} from './create-editor-environment'
import { useCanvasStore } from './canvas/index'
import { useHistoryStore } from './history/index'
import { useImageExportStore } from './image-export/index'
import { useThemeStore } from './theme/index'
import { useUiStore } from './ui/index'
import { useValidationStore } from './validation/index'
import { peekWorkflowMetaStore, useWorkflowMetaStore } from './workflow-meta/index'
import { peekWorkflowStore, useWorkflowStore } from './workflow/index'

/**
 * 装配本编辑器树 stores（含 theme，每树一份）。
 * 宿主请用 `<WorkflowConfigProvider>`（可传 `:theme`）；勿在 App setup 裸调后同组件 inject。
 * 测试 / 无组件边界时仍可直接调用；端口见 `provideEditorPorts()`。
 */
export function provideEditorStores(options: EditorEnvironmentOptions = {}) {
  const stores = createEditorEnvironment({
    rules: options.rules ?? productionNodeRules,
    report: options.report,
    redactSecrets: options.redactSecrets,
  })
  provideEditorEnvironment(stores)
  return stores
}

/**
 * 已有上游 provide（如 WorkflowConfigProvider 包住顶栏+画布）则复用，否则新建。
 * WorkflowCanvas 应调这个，避免与宿主顶栏各持一份状态。
 * 注意：新建分支只兜底测试/上游部分 provide——provide 对同组件 inject 不可见，
 * 画布自身 composable 与节点壳 ports 仍要求 WorkflowConfigProvider（或
 * provideEditorStores + provideEditorPorts）在上游。
 */
export function ensureEditorStores() {
  if (peekWorkflowStore() && peekWorkflowMetaStore()) {
    return {
      theme: useThemeStore(),
      workflow: useWorkflowStore(),
      workflowMeta: useWorkflowMetaStore(),
      canvas: useCanvasStore(),
      ui: useUiStore(),
      history: useHistoryStore(),
      validation: useValidationStore(),
      imageExport: useImageExportStore(),
      redactSecrets: false,
    }
  }
  return provideEditorStores()
}
