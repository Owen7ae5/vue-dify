import { nodeRegistry } from '@mg/worker-flow-nodes'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { useGraphActions, type EditorGraphActions } from './useGraphActions'
import type { GraphSessionDeps } from './graph-actions/session'

export { useGraphActions }

export type NodeActionsDeps = GraphSessionDeps & {
  actions?: EditorGraphActions
}

/**
 * 文档调用面：加节点、打开配置、删除。
 * 图突变仍走 `useGraphActions`，这里只收口。
 */
export function useNodeActions(deps?: NodeActionsDeps) {
  const workflow = deps?.workflow ?? useWorkflowStore()
  const canvas = deps?.canvas ?? useCanvasStore()
  const sessionDeps: GraphSessionDeps = {
    workflow,
    canvas,
    ui: deps?.ui,
    history: deps?.history,
    meta: deps?.meta,
  }
  const actions = deps?.actions ?? useGraphActions(sessionDeps)

  function addNode(type: BlockEnum, position: { x: number; y: number }) {
    if (!nodeRegistry.get(type)) return
    actions.addNodeAt(type, position)
  }

  function openNode(nodeId: string) {
    const node = workflow.nodes.find((item) => item.id === nodeId)
    if (!node) return
    canvas.selectNodes([nodeId])
    actions.selectNode(nodeId)
  }

  function deleteNode(nodeId: string) {
    if (!workflow.nodes.some((item) => item.id === nodeId)) return
    actions.selectNode(nodeId, { openPanel: false })
    actions.removeSelected()
  }

  function deleteSelected() {
    actions.removeSelected()
  }

  return { addNode, openNode, deleteNode, deleteSelected }
}
