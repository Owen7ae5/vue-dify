export { WorkflowCanvas, WorkflowEditor } from './canvas'

// ── 宿主树根（provide stores + theme）───────────────────────────────────────
export { WorkflowConfigProvider } from './components/configProvider'
export type { WorkflowConfigProviderProps } from './components/configProvider'
export type { EditorReport, EditorReportEvent } from './stores/create-editor-environment'

// ── 契约（props / emits / slots / expose 占位）──────────────────────────────
export type {
  WorkflowEditorProps,
  WorkflowEditorEmits,
  WorkflowEditorSlots,
  WorkflowEditorExpose,
  WorkflowMetaApi,
  WorkflowEditorModeApi,
  WorkflowDslApi,
  WorkflowImageExportApi,
  ExportImageOptions,
} from './host/editor-surface'

// ── 文档元数据（顶栏左：名 + 模式）──────────────────────────────────────────
export { useWorkflowMeta, AppMode } from './composables/useWorkflowMeta'

// ── 编辑器交互模式（edit / preview）─────────────────────────────────────────
export { useWorkflowEditorMode, EditorMode } from './composables/useWorkflowEditorMode'

// ── 文档 DSL ─────────────────────────────────────────────────────────────────
export { useWorkflowDsl } from './composables/useWorkflowDsl'

// ── 画布截图 ─────────────────────────────────────────────────────────────────
export { useWorkflowImageExport } from './stores/image-export'
export {
  IMAGE_FORMATS,
  IMAGE_FORMAT_LABEL,
  IMAGE_EXPORT_SECTIONS,
  EXPORT_SCOPES,
} from '@mg/worker-flow-core'
export type { ImageFormat, ExportScope } from '@mg/worker-flow-core'

// ── 主题 ─────────────────────────────────────────────────────────────────────
export {
  useWorkflowTheme,
  ThemeMode,
  applyTheme,
  resolveInitialTheme,
} from './composables/useWorkflowTheme'

// ── 快捷键 ───────────────────────────────────────────────────────────────────
export {
  useWorkflowHotkeys,
  shortcutHelpItems,
  chordLabel,
  CHORD_TITLES,
  CHORD_IDS,
} from './composables/useWorkflowHotkeys'
export type { ShortcutHelpItem, ChordId, ChordPlatform } from './composables/useWorkflowHotkeys'

// ── 变量 ─────────────────────────────────────────────────────────────────────
export { useWorkflowVariables } from './composables/useWorkflowVariables'
export type { VariablesMode } from './composables/useWorkflowVariables'

// ── 校验 ─────────────────────────────────────────────────────────────────────
export { useWorkflowValidation } from './composables/useWorkflowValidation'
export type {
  Issue,
  IssueGroup,
  IssueLevel,
  IssueCode,
  ValidationResult,
  NodeIssueBadge,
} from './composables/useWorkflowValidation'

// ── 其它公共 Composable ──────────────────────────────────────────────────────
export { useAvailableVariables } from './composables/useAvailableVariables'
export { useGraphActions, useNodeActions } from './composables/useNodeActions'
export { useUndoRedo } from './composables/useUndoRedo'
export { useWorkflow } from './composables/useWorkflow'

// ── WorkflowOptionHost 注入 ────────────────────────────────────────────────────────
// 按编辑器树 provide（`host` prop 或 `provideWorkflowOptionHost`），勿 app 根挂一份给多实例共用。
export {
  WORKFLOW_OPTION_HOST_KEY,
  provideWorkflowOptionHost,
  useWorkflowOptionHost,
} from '@mg/worker-flow-nodes'
export type { WorkflowOptionHost, WorkflowOption } from '@mg/worker-flow-nodes'

// ── @internal：高级接入场景保留，宿主请优先 WorkflowConfigProvider / 分域 composable ─
// 直接操作 Store 会绕过 composable 封装的防护逻辑，请谨慎使用。
export { useHistoryStore, useWorkflowMetaStore, useWorkflowStore } from './stores'
export { provideEditorStores, ensureEditorStores, useProvideThemeStore } from './stores'
