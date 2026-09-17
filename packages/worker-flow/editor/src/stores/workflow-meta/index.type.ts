import type { AppMode } from '@mg/worker-flow-core/types/workflow'
import type {
  WorkflowDependency,
  WorkflowFeatures,
  WorkflowVariable,
} from '@mg/worker-flow-core/types/workflow'
import type { createWorkflowMetaStore } from './store'

export type HydrateOptions = {
  name?: string
  description?: string
  icon?: string
  icon_type?: string
  icon_background?: string
  use_icon_as_answer_icon?: boolean
  selectId?: string | null
  openPanel?: boolean
  mode?: AppMode
  environmentVariables?: WorkflowVariable[]
  conversationVariables?: WorkflowVariable[]
  features?: WorkflowFeatures
  dependencies?: WorkflowDependency[]
}

export type WorkflowMetaStore = ReturnType<typeof createWorkflowMetaStore>
