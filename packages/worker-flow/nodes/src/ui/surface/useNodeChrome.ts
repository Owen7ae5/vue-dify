import { inject } from 'vue'
import type { InjectionKey } from 'vue'
import { NODE_CHROME_KEY } from '@mg/worker-flow-core/domain/ports'
import type { NodeChromeApi, NodeChromeFactory } from '@mg/worker-flow-core/domain/ports'

const key = NODE_CHROME_KEY as InjectionKey<NodeChromeFactory>

export function useNodeChrome(nodeId: () => string): NodeChromeApi {
  const factory = inject(key, null)
  if (!factory) {
    throw new Error('NodeChromeFactory 未注入：请在 WorkflowConfigProvider 下使用节点壳')
  }
  return factory(nodeId)
}
