import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import type { VarType } from '@mg/worker-flow-core/types/workflow'

export function useAvailableVariables() {
  const actions = useGraphActions()

  function of(nodeId: string, expected?: VarType) {
    return actions.getUpstreamVars(nodeId, expected)
  }

  return { of }
}
