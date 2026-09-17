import { computed, reactive, shallowRef, watch } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import { type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import {
  nodeIssueBadge,
  validateGraphStructure,
  validateNode,
} from '@mg/worker-flow-core/domain/validation'
import type { Issue, ValidationResult } from '@mg/worker-flow-core/domain/validation'
import type { WorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'

const EMPTY_ISSUES: Issue[] = []

export function createValidationStore(workflow: WorkflowStore, rules?: NodeRules) {
  const graphIssues = computed<Issue[]>(() =>
    validateGraphStructure(
      {
        nodes: workflow.nodes,
        edges: workflow.edges,
        viewport: workflow.viewport,
      },
      rules,
    ),
  )

  const nodeCache = new Map<string, { data: unknown; issues: Issue[] }>()
  const nodeIssuesMap = shallowRef(new Map<string, Issue[]>())

  // `workflow.nodes` 是 shallowRef：`mutateNodeInPlace` 的就地补丁不触发本 watch，
  // 校验在 Preview commit / apply 的 `setGraph` 时收敛——有意为之，避免逐键校验。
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

  const result = computed<ValidationResult>(() => {
    const issues = [...graphIssues.value]
    for (const nodeIssues of nodeIssuesMap.value.values()) issues.push(...nodeIssues)

    issues.sort((l, r) => {
      if (l.code !== r.code) return l.code.localeCompare(r.code)
      return (l.nodeId ?? '').localeCompare(r.nodeId ?? '')
    })

    let errors = 0,
      warnings = 0
    for (const item of issues) {
      if (item.level === 'error') errors++
      else warnings++
    }

    return { issues, errors, warnings }
  })

  const byNodeId = computed(() => {
    const map = new Map<string, Issue[]>()
    for (const issue of result.value.issues) {
      if (!issue.nodeId) continue
      const list = map.get(issue.nodeId)
      if (list) list.push(issue)
      else map.set(issue.nodeId, [issue])
    }
    return map
  })

  function issuesOf(id: string) {
    return byNodeId.value.get(id) ?? EMPTY_ISSUES
  }
  function issuesOfField(id: string, f: string) {
    return issuesOf(id).filter((i) => i.field === f)
  }
  function badgeOf(id: string) {
    return nodeIssueBadge(result.value.issues, workflow.nodes, id)
  }

  return reactive({ result, issuesOf, issuesOfField, badgeOf })
}

const [provideValidationStore, injectValidationStore] = useContext(
  { name: 'ValidationStore', key: Symbol.for('mg.wf.ValidationStore') },
  createValidationStore,
)

export const useProvideValidationStore = provideValidationStore

export function useValidationStore() {
  return injectValidationStore('useValidationStore')
}
