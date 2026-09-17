import { computed, inject } from 'vue'
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import {
  useWorkflowStore,
  type WorkflowStore,
} from '@mg/worker-flow-editor/stores/workflow/index'
import { useUiStore, type UiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import type { BlockEnum, NodeByType } from '@mg/worker-flow-core/types/workflow'

/** 配置栏对着的节点；未 provide 时退回当前选中。 */
export const PANEL_NODE_ID_KEY: InjectionKey<Ref<string | null>> = Symbol('panel-node-id')

export type PanelNodeIdDeps = {
  ui?: UiStore
  heldId?: Ref<string | null>
}

export function usePanelNodeId(deps?: PanelNodeIdDeps): ComputedRef<string | null> {
  const ui = deps?.ui ?? useUiStore()
  const heldId = deps?.heldId ?? inject(PANEL_NODE_ID_KEY, null)
  return computed(() => heldId?.value ?? ui.selectedNodeId)
}

export type NodeDataDeps = PanelNodeIdDeps & {
  workflow?: WorkflowStore
}

/**
 * 读取当前配置目标节点的强类型数据。取代已删除的 `store.selectedFields`。
 *
 * 后者曾用 `nodeFields()` 把判别联合摊平成全字段并集，于是任何面板都能读任何节点的字段，
 * 读错字段名也只会静默得到 undefined。这里改为用守卫收窄，字段级类型安全。
 *
 * 可以传多个类型，用于一个面板服务多种节点的情况（`StartPanel` 同时服务 Start 与
 * HumanInput）。必须把服务范围**如实列全**：漏一个的话，选中那个类型时 data 恒为 null，
 * 且 `useNodePanelCommit` 的提交会在 dev 期抛错。
 *
 * 返回 null 表示目标节点的类型不在 `types` 内，或当前没有配置目标。
 * 栏关闭后不再 provide，读数退回当前选中。
 */
export function useNodeData<K extends BlockEnum>(types: [K, ...K[]], deps?: NodeDataDeps) {
  const workflow = deps?.workflow ?? useWorkflowStore()
  const nodeId = usePanelNodeId(deps)
  return computed<NodeByType[K] | null>(() => {
    const id = nodeId.value
    const data = id ? (workflow.nodes.find((item) => item.id === id)?.data ?? null) : null
    for (const type of types) {
      if (isNodeType(data, type)) return data
    }
    return null
  })
}
