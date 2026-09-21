import { computed, type Ref } from 'vue'
import type { PanelHost } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { useValidationStore } from '@mg/worker-flow-editor/stores/validation/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { useWorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'
import { EditorMode } from '@mg/worker-flow-core/types/workflow'

/** 把 editor stores 接到 nodes/ui/_base PanelHost 契约上。 */
export function createEditorPanelHost(nodeId: Ref<string | null>): PanelHost {
  const workflow = useWorkflowStore()
  const actions = useGraphActions()
  const validation = useValidationStore()
  const ui = useUiStore()
  const meta = useWorkflowMetaStore()

  const data = computed(() => {
    const id = nodeId.value
    if (!id) return null
    const node = workflow.nodes.find((item) => item.id === id)
    return (node?.data ?? null) as Record<string, unknown> | null
  })

  const graph = computed(() => ({
    nodes: workflow.nodes,
    edges: workflow.edges,
    viewport: workflow.viewport,
  }))

  const disabled = computed(() => ui.editorMode === EditorMode.Preview)

  return {
    nodeId,
    data,
    graph,
    rules: actions.rules,
    disabled,
    appMode: computed(() => meta.appMode),
    commit(patch) {
      if (disabled.value) return
      const id = nodeId.value
      if (!id) return
      actions.updateNodeData(id, patch)
    },
    issuesOfField(field) {
      const id = nodeId.value
      if (!id) return []
      return validation.issuesOfField(id, field)
    },
  }
}
