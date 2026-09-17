import type { CanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import type { UiStore } from '@mg/worker-flow-editor/stores/ui/index'
import type { WorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import type { createHistoryStore } from './store'

export type HistoryStoreDeps = {
  workflow: WorkflowStore
  canvas: CanvasStore
  ui: UiStore
}

export type HistoryStore = ReturnType<typeof createHistoryStore>
