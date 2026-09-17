import { inject } from 'vue'
import type { InjectionKey } from 'vue'
import { GRAPH_ACTIONS_KEY } from '@mg/worker-flow-core/domain/ports'
import type { GraphActions } from '@mg/worker-flow-core/domain/ports'

const key = GRAPH_ACTIONS_KEY as InjectionKey<GraphActions>

export function useGraphActions(): GraphActions {
  const actions = inject(key, null)
  if (!actions) {
    throw new Error('GraphActions 未注入：请在 WorkflowConfigProvider 下使用节点/画布')
  }
  return actions
}
