import { nextTick, watch } from 'vue'
import { useThrottleFn } from '@vueuse/core'
import {
  nodeAbsolutePosition,
  nodeOccupiedHeight,
  nodeOccupiedWidth,
} from '@mg/worker-flow-core/domain/canvas/layout'
import type { CanvasContext } from './canvas-context'

export function useCanvasViewport(ctx: CanvasContext) {
  const { workflow, ui, vueFlow } = ctx
  const {
    setCenter,
    setViewport,
    fitView,
    zoomTo,
    updateNodeInternals,
    viewport,
    onInit,
    onViewportChange,
    onViewportChangeEnd,
  } = vueFlow

  const mirrorViewport = useThrottleFn(
    (next: { x: number; y: number; zoom: number }) => {
      workflow.syncViewport(next)
    },
    100,
    true,
    true,
  )

  function applyViewport(next: { x: number; y: number; zoom: number }) {
    return setViewport({ ...next })
  }

  watch(
    () => ui.focusSeq,
    async () => {
      const id = ui.focusNodeId
      if (!id) return
      await nextTick()
      const node = workflow.nodes.find((item) => item.id === id)
      if (!node) return
      const origin = nodeAbsolutePosition(workflow.nodes, node)
      const width = nodeOccupiedWidth(node)
      const height = nodeOccupiedHeight(node)
      void setCenter(origin.x + width / 2, origin.y + height / 2, {
        zoom: viewport.value.zoom,
        duration: 200,
      })
    },
  )

  watch(
    () => ui.applyViewportSeq,
    async () => {
      try {
        await nextTick()
        await applyViewport(workflow.viewport)
        await nextTick()
        updateNodeInternals()
      } finally {
        ui.endCanvasRelayout()
      }
    },
  )

  watch(
    () => ui.fitViewSeq,
    async () => {
      try {
        await nextTick()
        await fitView({ padding: 0.2 })
        await nextTick()
        updateNodeInternals()
      } finally {
        ui.endCanvasRelayout()
      }
    },
  )

  watch(
    () => ui.zoomToSeq,
    () => {
      void zoomTo(ui.zoomToTarget)
    },
  )

  onInit(() => {
    void applyViewport(workflow.viewport).then(() => {
      performance.mark('wf:canvas-ready')
      try {
        performance.measure('wf:time-to-interactive', 'wf:boot', 'wf:canvas-ready')
      } catch {
        // 热更新或测试挂载时可能没有 wf:boot，不度量即可
      }
    })
  })

  onViewportChange((next) => {
    void mirrorViewport(next)
  })

  onViewportChangeEnd((next) => {
    workflow.syncViewport(next)
  })
}
