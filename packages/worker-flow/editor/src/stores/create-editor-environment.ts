import { provide } from 'vue'
import { bindNodeRules, type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { createCanvasStore } from './canvas/index'
import { createHistoryStore } from './history/index'
import { createImageExportStore } from './image-export/index'
import { createThemeStore } from './theme/index'
import { createUiStore } from './ui/index'
import { createValidationStore } from './validation/index'
import { createWorkflowMetaStore } from './workflow-meta/index'
import { createWorkflowStore } from './workflow/index'

export type EditorReportEvent = { kind: string } & Record<string, unknown>

export type EditorReport = (event: EditorReportEvent) => void

export type EditorEnvironmentOptions = {
  rules?: NodeRules
  report?: EditorReport
  redactSecrets?: boolean
}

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
  rules?: NodeRules
  report?: EditorReport
  redactSecrets: boolean
}

export const EDITOR_STORE_KEYS: Record<
  Exclude<keyof EditorEnvironment, 'rules' | 'report' | 'redactSecrets'>,
  symbol
> = {
  theme: Symbol.for('mg.wf.ThemeStore'),
  workflow: Symbol.for('mg.wf.WorkflowStore'),
  workflowMeta: Symbol.for('mg.wf.WorkflowMetaStore'),
  canvas: Symbol.for('mg.wf.CanvasStore'),
  ui: Symbol.for('mg.wf.UiStore'),
  history: Symbol.for('mg.wf.HistoryStore'),
  validation: Symbol.for('mg.wf.ValidationStore'),
  imageExport: Symbol.for('mg.wf.ImageExportStore'),
}

export function createEditorEnvironment(options: EditorEnvironmentOptions = {}): EditorEnvironment {
  const { rules, report, redactSecrets = false } = options
  // ponytail: 未带 rules 的 domain 助手仍读全局；多树最后一棵赢。升级：Vue chrome 全改传 session.rules 后删掉这行。
  if (rules) bindNodeRules(rules)
  const theme = createThemeStore()
  const workflow = createWorkflowStore()
  const workflowMeta = createWorkflowMetaStore(workflow.markDirty)
  const canvas = createCanvasStore()
  const ui = createUiStore(workflow)
  const history = createHistoryStore({ workflow, canvas, ui })
  const validation = createValidationStore(workflow, rules)
  const imageExport = createImageExportStore()
  return {
    theme,
    workflow,
    workflowMeta,
    canvas,
    ui,
    history,
    validation,
    imageExport,
    rules,
    report,
    redactSecrets,
  }
}

export function provideEditorEnvironment(stores: EditorEnvironment) {
  for (const name of Object.keys(EDITOR_STORE_KEYS) as Array<keyof typeof EDITOR_STORE_KEYS>) {
    provide(EDITOR_STORE_KEYS[name], stores[name])
  }
}
