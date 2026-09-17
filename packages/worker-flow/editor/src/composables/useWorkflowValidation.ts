import { computed } from 'vue'
import { toRefs } from 'vue'
import type { EditorGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { groupIssues } from '@mg/worker-flow-core/domain/validation'
import type {
  Issue,
  IssueGroup,
  IssueLevel,
  IssueCode,
  ValidationResult,
  NodeIssueBadge,
} from '@mg/worker-flow-core/domain/validation'
import { useUiStore, type UiStore } from '@mg/worker-flow-editor/stores/ui/index'
import {
  useValidationStore,
  type ValidationStore,
} from '@mg/worker-flow-editor/stores/validation/index'
import {
  useWorkflowStore,
  type WorkflowStore,
} from '@mg/worker-flow-editor/stores/workflow/index'

/** 校验 / 检查清单数据 + 定位节点。浮层开合由宿主自管。 */
export function useWorkflowValidation(
  validation?: ValidationStore,
  workflow?: WorkflowStore,
  ui?: UiStore,
  actions?: EditorGraphActions,
) {
  const validationStore = validation ?? useValidationStore()
  const workflowStore = workflow ?? useWorkflowStore()
  const uiStore = ui ?? useUiStore()
  const actionStore = actions
  const { result } = toRefs(validationStore)

  const groups = computed(() => groupIssues(result.value.issues, workflowStore.nodes))
  const errorCount = computed(() => result.value.errors)
  const warningCount = computed(() => result.value.warnings)

  function locate(nodeId: string, options?: { openPanel?: boolean }) {
    actionStore?.selectNode(nodeId, options)
    uiStore.requestFocus(nodeId)
  }

  return {
    result,
    groups,
    errorCount,
    warningCount,
    issuesOf: validationStore.issuesOf,
    issuesOfField: validationStore.issuesOfField,
    badgeOf: validationStore.badgeOf,
    locate,
  }
}

export type { Issue, IssueGroup, IssueLevel, IssueCode, ValidationResult, NodeIssueBadge }
