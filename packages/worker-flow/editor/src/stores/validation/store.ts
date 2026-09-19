import { computed, getCurrentScope, onScopeDispose, reactive, shallowRef, watch } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import { type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import {
  byCodeThenNode,
  issuesByNodeId,
  nodeIssueBadges,
  validateGraphStructure,
} from '@mg/worker-flow-core/domain/validation'
import type {
  Issue,
  NodeIssueBadge,
  ValidationResult,
} from '@mg/worker-flow-core/domain/validation'
import type { WorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { createNodeIssuesChannel } from './node-issues'

const EMPTY_ISSUES: Issue[] = []
const VALIDATION_DEBOUNCE_MS = 300

/**
 * 图级校验（`buildVarIndex` 每节点一次 BFS）是 O(N²)，不放在按键路径上：
 * nodes/edges 换引用只触发防抖，停手或 `hydrateGraph` → `refresh()` 后收敛。
 * 逐节点校验走 `node-issues` 同步通道，字段错误即时；徽标仍吃防抖整包。
 * `issuesOf` / `result` 合并两路。要同步读最新图级结果的地方显式调 `refresh()`。
 */
export function createValidationStore(workflow: WorkflowStore, rules?: NodeRules) {
  const nodeIssuesMap = createNodeIssuesChannel(workflow, rules)
  const graphIssuesRef = shallowRef<Issue[]>(EMPTY_ISSUES)
  const graphByNodeIdRef = shallowRef(new Map<string, Issue[]>())
  const badgeByIdRef = shallowRef(new Map<string, NodeIssueBadge | null>())
  let timer: ReturnType<typeof setTimeout> | undefined

  function refresh() {
    clearTimeout(timer)
    timer = undefined
    const nodes = workflow.nodes
    const graphIssues = validateGraphStructure(
      { nodes, edges: workflow.edges, viewport: workflow.viewport },
      rules,
    )
    graphIssuesRef.value = graphIssues
    graphByNodeIdRef.value = issuesByNodeId(graphIssues)

    const combined = [...graphIssues]
    nodeIssuesMap.value.forEach((nodeIssues) => combined.push(...nodeIssues))
    combined.sort(byCodeThenNode)
    badgeByIdRef.value = nodeIssueBadges(combined, nodes)
  }

  watch([() => workflow.nodes, () => workflow.edges], () => {
    clearTimeout(timer)
    timer = setTimeout(refresh, VALIDATION_DEBOUNCE_MS)
  })
  if (getCurrentScope()) onScopeDispose(() => clearTimeout(timer))

  refresh()

  const result = computed<ValidationResult>(() => {
    const issues = [...graphIssuesRef.value]
    nodeIssuesMap.value.forEach((nodeIssues) => issues.push(...nodeIssues))
    issues.sort(byCodeThenNode)
    let errors = 0,
      warnings = 0
    for (const item of issues) {
      if (item.level === 'error') errors++
      else warnings++
    }
    return { issues, errors, warnings }
  })

  const issuesOf = (id: string) => {
    const own = nodeIssuesMap.value.get(id) ?? EMPTY_ISSUES
    const graph = graphByNodeIdRef.value.get(id) ?? EMPTY_ISSUES
    return own.length && graph.length ? own.concat(graph) : own.length ? own : graph
  }
  const issuesOfField = (id: string, f: string) => issuesOf(id).filter((issue) => issue.field === f)
  const badgeOf = (id: string) => badgeByIdRef.value.get(id) ?? null

  return reactive({ result, issuesOf, issuesOfField, badgeOf, refresh })
}

const [provideValidationStore, injectValidationStore] = useContext(
  { name: 'ValidationStore', key: Symbol.for('mg.wf.ValidationStore') },
  createValidationStore,
)

export const useProvideValidationStore = provideValidationStore

export function useValidationStore() {
  return injectValidationStore('useValidationStore')
}
