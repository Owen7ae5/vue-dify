import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'

export function useWorkflow() {
  const workflow = useWorkflowStore()
  const actions = useGraphActions()
  return { workflow, actions }
}
