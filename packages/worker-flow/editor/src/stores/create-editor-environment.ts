import { provide } from 'vue'
import type { NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { createCanvasStore } from './canvas/index'
import { createHistoryStore } from './history/index'
import { createImageExportStore } from './image-export/index'
import { createThemeStore } from './theme/index'
import { createUiStore } from './ui/index'
import { createValidationStore } from './validation/index'
import { createWorkflowMetaStore } from './workflow-meta/index'
import { createWorkflowStore } from './workflow/index'

/**
 * 装配一个完整的编辑器树 store 集合。
 * 生产在 setup 中 `provideEditorEnvironment()`；测试直接拿 map 注入。
 */
export type EditorEnvironment = {
  theme: ReturnType<typeof createThemeStore>
  workflow: ReturnType<typeof createWorkflowStore>
  workflowMeta: ReturnType<typeof createWorkflowMetaStore>
  canvas: ReturnType<typeof createCanvasStore>
  ui: ReturnType<typeof createUiStore>
  history: ReturnType<typeof createHistoryStore>
  validation: ReturnType<typeof createValidationStore>
  imageExport: ReturnType<typeof createImageExportStore>
}

export const EDITOR_STORE_KEYS: Record<keyof EditorEnvironment, symbol> = {
  theme: Symbol.for('mg.wf.ThemeStore'),
  workflow: Symbol.for('mg.wf.WorkflowStore'),
  workflowMeta: Symbol.for('mg.wf.WorkflowMetaStore'),
  canvas: Symbol.for('mg.wf.CanvasStore'),
  ui: Symbol.for('mg.wf.UiStore'),
  history: Symbol.for('mg.wf.HistoryStore'),
  validation: Symbol.for('mg.wf.ValidationStore'),
  imageExport: Symbol.for('mg.wf.ImageExportStore'),
}

export function createEditorEnvironment(rules?: NodeRules): EditorEnvironment {
  const theme = createThemeStore()
  const workflow = createWorkflowStore()
  const workflowMeta = createWorkflowMetaStore(workflow.markDirty)
  const canvas = createCanvasStore()
  const ui = createUiStore(workflow)
  const history = createHistoryStore({ workflow, canvas, ui })
  const validation = createValidationStore(workflow, rules)
  const imageExport = createImageExportStore()
  return { theme, workflow, workflowMeta, canvas, ui, history, validation, imageExport }
}

export function provideEditorEnvironment(stores: EditorEnvironment) {
  for (const [name, value] of Object.entries(stores)) {
    provide(EDITOR_STORE_KEYS[name as keyof EditorEnvironment], value)
  }
}
