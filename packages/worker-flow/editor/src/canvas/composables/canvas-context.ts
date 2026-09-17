import type { ComputedRef, Ref } from 'vue'
import { computed, ref } from 'vue'
import { useVueFlow } from '@vue-flow/core'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { useAlignSnap } from '@mg/worker-flow-editor/composables/useAlignSnap'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { locksCanvasScroll } from '@mg/worker-flow-core/domain/chrome'
import { ControlMode } from '@mg/worker-flow-core/types/workflow'

export type CanvasContext = {
  workflow: ReturnType<typeof useWorkflowStore>
  canvas: ReturnType<typeof useCanvasStore>
  ui: ReturnType<typeof useUiStore>
  actions: ReturnType<typeof useGraphActions>
  snap: ReturnType<typeof useAlignSnap>
  vueFlow: ReturnType<typeof useVueFlow>

  isHand: ComputedRef<boolean>
  contextMenuOpen: ComputedRef<boolean>
  pointer: Ref<{ x: number; y: number } | null>
}

export function useCanvasContext(): CanvasContext {
  const workflow = useWorkflowStore()
  const canvas = useCanvasStore()
  const ui = useUiStore()
  const actions = useGraphActions()
  const snap = useAlignSnap()
  const vueFlow = useVueFlow()

  const isHand = computed(() => ui.controlMode === ControlMode.Hand)
  const contextMenuOpen = computed(() =>
    locksCanvasScroll({
      nodeMenu: canvas.nodeMenu,
      edgeMenu: canvas.edgeMenu,
      selectionMenu: canvas.selectionMenu,
      paneMenu: canvas.paneMenu,
      selectorOpen: canvas.selector.open,
    }),
  )

  return {
    workflow,
    canvas,
    ui,
    actions,
    snap,
    vueFlow,
    isHand,
    contextMenuOpen,
    pointer: ref(null),
  }
}
