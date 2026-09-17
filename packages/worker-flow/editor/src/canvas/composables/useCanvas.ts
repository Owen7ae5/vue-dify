import { computed } from 'vue'
import { useHotkeys } from '@mg/worker-flow-editor/composables/hotkeys/index'
import { shouldRenderOnlyVisibleElements } from '@mg/worker-flow-core/domain/canvas'
import { useCanvasContext } from './canvas-context'
import { useCanvasPointer } from './useCanvasPointer'
import { useBoxSelect } from './useBoxSelect'
import { useCanvasViewport } from './useCanvasViewport'
import { useVueFlowEvents } from './useVueFlowEvents'

/**
 * 画布事件 / 视口 / 框选 / 拖拽的装配层。
 * 具体行为已拆到子 composable；本文件只负责初始化上下文并暴露 Public API。
 */
export function useCanvas() {
  const ctx = useCanvasContext()

  useCanvasPointer(ctx)
  const box = useBoxSelect(ctx)
  useCanvasViewport(ctx)
  const { isValidConnection } = useVueFlowEvents(ctx, box)

  const onlyRenderVisibleElements = computed(() =>
    shouldRenderOnlyVisibleElements({
      capturingCanvas: ctx.canvas.capturingCanvas,
      relayoutingCanvas: ctx.ui.relayoutingCanvas,
    }),
  )

  useHotkeys({
    onEscape: () => {
      ctx.canvas.closeMenus()
    },
  })

  return {
    isHand: ctx.isHand,
    contextMenuOpen: ctx.contextMenuOpen,
    isValidConnection,
    helperLines: ctx.snap.lines,
    applySnap: ctx.snap.apply,
    onlyRenderVisibleElements,
  }
}

export { useCanvas as useWorkflowCanvas }
