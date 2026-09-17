import { inject } from 'vue'
import type { InjectionKey } from 'vue'
import { NODE_VALIDATION_KEY } from '@mg/worker-flow-core/domain/ports'
import type { NodeValidationApi } from '@mg/worker-flow-core/domain/ports'

const key = NODE_VALIDATION_KEY as InjectionKey<NodeValidationApi>

export function useNodeValidation(): NodeValidationApi {
  const api = inject(key, null)
  if (!api) {
    throw new Error('NodeValidationApi 未注入：请在 WorkflowConfigProvider 下使用节点壳')
  }
  return api
}
