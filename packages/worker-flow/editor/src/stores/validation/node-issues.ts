import { shallowRef, watch } from 'vue'
import { validateNode } from '@mg/worker-flow-core/domain/validation'
import type { Issue } from '@mg/worker-flow-core/domain/validation'
import type { NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import type { WorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'

/**
 * 逐节点校验的同步通道：`nodes` 换引用时只重算 data 变了的 `validateNode`，
 * 再 O(N) 重建 map。`mutateNodeInPlace` 不换数组，本通道看不见，等下一次 `setGraph`。
 */
export function createNodeIssuesChannel(workflow: WorkflowStore, rules?: NodeRules) {
  const nodeIssuesMap = shallowRef(new Map<string, Issue[]>())
  const nodeCache = new Map<string, { data: unknown; issues: Issue[] }>()

  watch(
    () => workflow.nodes,
    (nodes) => {
      const next = new Map<string, Issue[]>()
      let changed = false
      for (const node of nodes) {
        const cached = nodeCache.get(node.id)
        if (cached?.data === node.data) {
          next.set(node.id, cached.issues)
        } else {
          const issues = validateNode(node.data, node.id, rules)
          nodeCache.set(node.id, { data: node.data, issues })
          next.set(node.id, issues)
          changed = true
        }
      }
      for (const id of nodeCache.keys()) {
        if (!next.has(id)) {
          nodeCache.delete(id)
          changed = true
        }
      }
      if (changed || nodeIssuesMap.value.size !== next.size) nodeIssuesMap.value = next
    },
    { flush: 'sync', immediate: true },
  )

  return nodeIssuesMap
}
