import { watch } from 'vue'
import { tryOnScopeDispose } from '@vueuse/core'
import {
  BoxSelectEnd,
  filterBoxSelectIds,
  isBoxSelectable,
  isBoxSelectGesture,
  resolveBoxSelectEnd,
  selectionAutoPan,
  selectionRectFromPoints,
  shouldClearClickOnPaneClick,
} from '@mg/worker-flow-core/domain/chrome'
import type { CanvasContext } from './canvas-context'

export type BoxSelectApi = {
  ignoreNextPaneClick: boolean
  clickAwayFromCanvas: () => void
  onSelectionStart: (event: { clientX: number; clientY: number }) => void
  onSelectionEnd: () => void
}

export function useBoxSelect(ctx: CanvasContext): BoxSelectApi {
  const { workflow, canvas, ui, actions, vueFlow } = ctx
  const {
    addSelectedNodes,
    removeSelectedNodes,
    getIntersectingNodes,
    screenToFlowCoordinate,
    userSelectionRect,
    userSelectionActive,
    panBy,
    autoPanSpeed,
    findNode,
    vueFlowRef,
    viewport,
  } = vueFlow

  let lastSelectionSize = { width: 0, height: 0 }
  let selectionOrigin: { x: number; y: number } | null = null
  let boxSelectLocked = false
  let selectionPanRaf = 0
  let ignoreNextPaneClick = false
  let ignorePaneClickTimer = 0

  function deselectNodes(ids: readonly string[]) {
    const nodes = ids.flatMap((id) => {
      const node = findNode(id)
      return node ? [node] : []
    })
    if (nodes.length) removeSelectedNodes(nodes)
  }

  function applyBoxSelectLock(on: boolean) {
    boxSelectLocked = on
    for (const node of workflow.nodes) {
      if (!node.parentNode) continue
      const current = (node as { selectable?: boolean }).selectable
      if (on) {
        if (current === false) continue
        ;(node as { selectable?: boolean }).selectable = false
      } else if (current !== undefined) {
        delete (node as { selectable?: boolean }).selectable
      }
    }
  }

  function stopSelectionAutoPan() {
    if (selectionPanRaf) cancelAnimationFrame(selectionPanRaf)
    selectionPanRaf = 0
    selectionOrigin = null
  }

  function applySelectionAfterPan(delta: { x: number; y: number }) {
    const root = vueFlowRef.value
    const pointer = ctx.pointer.value
    const rect = userSelectionRect.value
    if (!root || !pointer || !rect) return
    const bounds = root.getBoundingClientRect()
    userSelectionRect.value = selectionRectFromPoints(
      { x: rect.startX + delta.x, y: rect.startY + delta.y },
      { x: pointer.x - bounds.left, y: pointer.y - bounds.top },
    )
    const origin = selectionOrigin
    if (!origin) return
    const end = screenToFlowCoordinate(pointer)
    const hits = getIntersectingNodes(
      {
        x: Math.min(origin.x, end.x),
        y: Math.min(origin.y, end.y),
        width: Math.abs(end.x - origin.x),
        height: Math.abs(end.y - origin.y),
      },
      true,
    )
    const keep = new Set(
      filterBoxSelectIds(
        workflow.nodes,
        hits.map((node) => node.id),
      ),
    )
    addSelectedNodes(hits.filter((node) => keep.has(node.id)))
  }

  function tickSelectionAutoPan() {
    if (!userSelectionActive.value) {
      selectionPanRaf = 0
      return
    }
    const root = vueFlowRef.value
    const pointer = ctx.pointer.value
    if (root && pointer) {
      const bounds = root.getBoundingClientRect()
      const delta = selectionAutoPan(
        { x: pointer.x - bounds.left, y: pointer.y - bounds.top },
        bounds,
        autoPanSpeed.value,
      )
      if (delta.x || delta.y) {
        const prev = viewport.value
        panBy(delta)
        viewport.value = {
          x: prev.x + delta.x,
          y: prev.y + delta.y,
          zoom: prev.zoom,
        }
        applySelectionAfterPan(delta)
      }
    }
    selectionPanRaf = requestAnimationFrame(tickSelectionAutoPan)
  }

  function startSelectionAutoPan() {
    if (selectionPanRaf) return
    selectionPanRaf = requestAnimationFrame(tickSelectionAutoPan)
  }

  function swallowNextPaneClick() {
    ignoreNextPaneClick = true
    window.clearTimeout(ignorePaneClickTimer)
    ignorePaneClickTimer = window.setTimeout(() => {
      ignoreNextPaneClick = false
    }, 200)
  }

  function clickAwayFromCanvas() {
    if (canvas.candidate) return
    canvas.closeMenus()
    canvas.clearPointerHover()
    actions.closeSelector()
    ctx.vueFlow.nodesSelectionActive.value = false
    if (
      !shouldClearClickOnPaneClick({
        hasCandidate: false,
        suppressPaneClick: ui.suppressPaneClick,
      })
    ) {
      return
    }
    actions.selectNode(null)
  }

  watch([userSelectionActive, userSelectionRect], ([active, rect]) => {
    if (rect) {
      lastSelectionSize = {
        width: Math.max(lastSelectionSize.width, rect.width),
        height: Math.max(lastSelectionSize.height, rect.height),
      }
    }
    if (!active) {
      canvas.setBoxSelecting(false)
      stopSelectionAutoPan()
      return
    }
    if (boxSelectLocked) {
      const extra = workflow.nodes.filter((node) => node.selected && !isBoxSelectable(node))
      if (extra.length) deselectNodes(extra.map((node) => node.id))
    }
    if (!isBoxSelectGesture(lastSelectionSize)) return
    canvas.setBoxSelecting(true)
    startSelectionAutoPan()
  })

  watch(
    () => canvas.clickedNodeId,
    (id) => {
      if (id) ctx.vueFlow.nodesSelectionActive.value = false
    },
  )

  function onSelectionStart(event: { clientX: number; clientY: number }) {
    lastSelectionSize = { width: 0, height: 0 }
    ctx.pointer.value = { x: event.clientX, y: event.clientY }
    selectionOrigin = screenToFlowCoordinate({
      x: event.clientX,
      y: event.clientY,
    })
    applyBoxSelectLock(true)
  }

  function onSelectionEnd() {
    const scoped = filterBoxSelectIds(
      workflow.nodes,
      workflow.nodes.filter((node) => node.selected).map((node) => node.id),
    )
    const keep = new Set(scoped)
    const extra = workflow.nodes.filter((node) => node.selected && !keep.has(node.id))
    if (extra.length) deselectNodes(extra.map((node) => node.id))
    applyBoxSelectLock(false)
    const outcome = resolveBoxSelectEnd(lastSelectionSize, scoped.length)
    lastSelectionSize = { width: 0, height: 0 }
    canvas.setBoxSelecting(false)
    if (outcome === BoxSelectEnd.paneClick) {
      clickAwayFromCanvas()
      swallowNextPaneClick()
      return
    }
    ctx.vueFlow.nodesSelectionActive.value = outcome === BoxSelectEnd.multiSelect
    if (!ui.selectedNodeId) actions.syncLayer()
    swallowNextPaneClick()
  }

  tryOnScopeDispose(() => {
    window.clearTimeout(ignorePaneClickTimer)
    stopSelectionAutoPan()
  })

  return {
    get ignoreNextPaneClick() {
      return ignoreNextPaneClick
    },
    clickAwayFromCanvas,
    onSelectionStart,
    onSelectionEnd,
  }
}
