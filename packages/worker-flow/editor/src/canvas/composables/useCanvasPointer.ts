import { useEventListener } from '@vueuse/core'
import { isEdgeHoverSurface } from '@mg/worker-flow-core/domain/chrome'
import type { CanvasContext } from './canvas-context'

const MENU_SURFACE = '[data-context-menu], [data-popover], [data-node-more]'

function isMenuSurface(event: PointerEvent) {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target]
  for (const node of path) {
    let current: unknown = node
    while (current && typeof current === 'object') {
      const closest = (current as { closest?: (selector: string) => unknown }).closest
      if (typeof closest === 'function') {
        if (closest.call(current, MENU_SURFACE)) return true
        break
      }
      const next =
        (current as { parentElement?: unknown }).parentElement ??
        (current as { parentNode?: unknown }).parentNode
      if (next === current) break
      current = next
    }
  }
  return false
}

export function useCanvasPointer(ctx: CanvasContext) {
  const { canvas, vueFlow } = ctx
  const { vueFlowRef, screenToFlowCoordinate } = vueFlow

  function trackPointer(event: PointerEvent) {
    const root = vueFlowRef.value
    if (!root || !(event.target instanceof Element) || !root.contains(event.target)) return
    canvas.setPointer(screenToFlowCoordinate({ x: event.clientX, y: event.clientY }))
  }

  useEventListener(
    window,
    'pointerdown',
    (event: PointerEvent) => {
      trackPointer(event)
      if (!ctx.contextMenuOpen.value) return
      if (isMenuSurface(event)) return
      canvas.closeMenus()
    },
    { capture: true },
  )

  useEventListener(
    window,
    'pointermove',
    (event: PointerEvent) => {
      ctx.pointer.value = { x: event.clientX, y: event.clientY }
      trackPointer(event)
      const hoverTarget = event.target instanceof Element ? event.target : null
      if (canvas.hoveredEdgeId && !isEdgeHoverSurface(hoverTarget)) {
        canvas.hoverEdge(null)
      }
    },
    { capture: true },
  )
}
