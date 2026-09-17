import type { WorkflowNode } from '@mg/worker-flow-core/types/workflow'
import type { createWorkflowStore } from './store'

/** 就地预览允许写的字段。不要把 `position` 放进来。 */
export type InPlaceNodePatch = {
  width?: number
  height?: number
  style?: WorkflowNode['style']
  data?: WorkflowNode['data']
  expandParent?: boolean
}

export type WorkflowStore = ReturnType<typeof createWorkflowStore>
