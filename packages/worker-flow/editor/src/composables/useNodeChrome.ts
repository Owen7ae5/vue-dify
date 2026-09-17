import { computed, provide } from 'vue'
import type { InjectionKey } from 'vue'
import { NODE_CHROME_KEY } from '@mg/worker-flow-core/domain/ports'
import type { NodeChromeApi, NodeChromeFactory } from '@mg/worker-flow-core/domain/ports'
import type { NodeChildBox } from '@mg/worker-flow-core/domain/ports'
import { canAddNextFrom } from '@mg/worker-flow-core/domain/graph'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'
import { opensConfigPanel } from '@mg/worker-flow-core/domain/node-rules'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { useWorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'
import type { WorkflowNode } from '@mg/worker-flow-core/types/workflow'

const key = NODE_CHROME_KEY as InjectionKey<NodeChromeFactory>

/**
 * 节点壳上的 Click / + 。开不开面板问 `opensConfigPanel`，Note / Unknown / 锚点只做 Click。
 * 实现留 editor；nodes 经 inject 的 factory 调用。
 */
export function createNodeChromeApi(nodeId: () => string): NodeChromeApi {
  const workflow = useWorkflowStore()
  const canvas = useCanvasStore()
  const ui = useUiStore()
  const meta = useWorkflowMetaStore()
  const actions = useGraphActions()

  const clicked = computed(() => canvas.isClickedNode(nodeId()))
  const adding = computed(() => canvas.shouldPinNodeAdd(nodeId()))
  const canAddNext = computed(
    () => ui.capabilities.createNodes && canAddNextFrom(workflow.graph, nodeId(), meta.appMode),
  )
  const canAddPrev = computed(
    () => ui.capabilities.createNodes && workflow.canAddPrevNode(nodeId(), meta.appMode),
  )
  const showMore = computed(() => ui.capabilities.createNodes)
  const morePinned = computed(() => canvas.shouldPinNodeMore(nodeId()))
  const capabilities = computed(() => ({
    containerResize: ui.capabilities.containerResize,
    noteInteract: ui.capabilities.noteInteract,
  }))
  const selectedNodeId = computed(() => ui.selectedNodeId)

  function onSelect(options?: { openPanel?: boolean }) {
    const id = nodeId()
    const type = workflow.nodes.find((node) => node.id === id)?.data.type
    actions.selectNode(id, {
      openPanel: options?.openPanel ?? (type ? opensConfigPanel(type) : false),
    })
  }

  function onAdd(_event: MouseEvent, anchor: SelectorAnchor, handleId = 'source') {
    actions.openSelector(nodeId(), handleId, anchor)
  }

  function onAddPrev(_event: MouseEvent, anchor: SelectorAnchor) {
    actions.openBeforeSelector(nodeId(), 'target', anchor)
  }

  function getNodeSize(id: string) {
    const node = workflow.nodes.find((item) => item.id === id)
    if (!node) return undefined
    return { width: node.width, height: node.height }
  }

  function listChildBoxes(parentId: string): NodeChildBox[] {
    const boxes: NodeChildBox[] = []
    for (const node of workflow.childrenByParent.get(parentId) ?? []) {
      const live = node as WorkflowNode & {
        dimensions?: { width?: number; height?: number }
      }
      const measured = (value: unknown) =>
        typeof value === 'number' && value > 0 ? value : undefined
      boxes.push({
        position: node.position,
        width: measured(live.dimensions?.width) ?? measured(node.width),
        height: measured(live.dimensions?.height) ?? measured(node.height),
        data: node.data,
      })
    }
    return boxes
  }

  return {
    clicked,
    adding,
    canAddNext,
    canAddPrev,
    showMore,
    morePinned,
    capabilities,
    selectedNodeId,
    onSelect,
    onAdd,
    onAddPrev,
    getNodeSize,
    listChildBoxes,
    closeMenus: () => canvas.closeMenus(),
    actions,
  }
}

export function provideNodeChromeFactory(): NodeChromeFactory {
  provide(key, createNodeChromeApi)
  return createNodeChromeApi
}

/** editor 包内仍可用；优先走已 provide 的 factory。 */
export function useNodeChrome(nodeId: () => string): NodeChromeApi {
  return createNodeChromeApi(nodeId)
}
