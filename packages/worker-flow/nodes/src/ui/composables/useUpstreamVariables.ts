import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { NodeOutPutVar } from '@mg/worker-flow-core/types/workflow'
import { tryUsePanelHost } from '../_base/host/panel-host'
import { createVariableResolver } from '@mg/worker-flow-core/domain/variable'

export type UseUpstreamVariablesOptions = {
  variables?: MaybeRefOrGetter<NodeOutPutVar[] | undefined>
}

/**
 * 统一解析上游节点输出变量。
 *
 * - 传入 `variables` 时直接使用（例如 FieldRenderer 传递给 VariableInput）
 * - 未传入时，从当前 PanelHost 的 graph 与 nodeId 自动解析
 * - 同时返回 host 与 resolver，供调用方做 token 序列化/读取 disabled
 */
export function useUpstreamVariables(options: UseUpstreamVariablesOptions = {}) {
  const host = tryUsePanelHost()
  const resolver = createVariableResolver(host?.rules)
  const groups = computed<NodeOutPutVar[]>(() => {
    const provided = toValue(options.variables)
    if (provided) return provided
    if (!host) return []
    const nodeId = host.nodeId.value
    return nodeId ? resolver.resolve(host.graph.value, nodeId) : []
  })
  return { host, resolver, groups }
}
