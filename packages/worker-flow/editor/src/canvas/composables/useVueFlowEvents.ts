import type { Connection } from '@vue-flow/core'
import { createCanvasController, type CanvasEventNode } from './canvas-controller'
import type { BoxSelectApi } from './useBoxSelect'
import type { CanvasContext } from './canvas-context'

/**
 * Vue Flow 事件适配层。决策逻辑在 `CanvasController`，这里只做事件格式转换与注册。
 */
export function useVueFlowEvents(ctx: CanvasContext, box: BoxSelectApi) {
  const c = createCanvasController(ctx, box)
  const {
    onConnect,
    onPaneClick,
    onNodeClick,
    onEdgeClick,
    onEdgeContextMenu,
    onEdgeMouseEnter,
    onEdgeMouseLeave,
    onNodeMouseEnter,
    onNodeMouseLeave,
    onNodeDragStart,
    onNodeDrag,
    onNodeDragStop,
    onMoveStart,
    onNodeContextMenu,
    onPaneContextMenu,
    onSelectionContextMenu,
    onSelectionStart,
    onSelectionEnd,
  } = ctx.vueFlow

  onConnect((connection: Connection) => c.handleConnect(connection))

  onPaneClick(() => c.handlePaneClick())

  onNodeClick(({ node }) => {
    c.handleNodeClick(node as CanvasEventNode)
  })

  onEdgeClick(({ edge }) => c.handleEdgeClick(edge))

  onEdgeContextMenu(({ event, edge }) => {
    event.preventDefault()
    c.handleEdgeContextMenu(event as unknown as { clientX: number; clientY: number }, edge)
  })

  onEdgeMouseEnter(({ edge }) => c.handleEdgeMouseEnter(edge))

  onEdgeMouseLeave(({ edge }) => c.handleEdgeMouseLeave(edge))

  onNodeMouseEnter(({ node }) => c.handleNodeMouseEnter(node as CanvasEventNode))

  onNodeMouseLeave(() => c.handleNodeMouseLeave())

  onNodeDragStart(({ node }) => {
    c.handleNodeDragStart(node as CanvasEventNode)
  })

  onNodeDrag(() => c.handleNodeDrag())

  onNodeDragStop(() => c.handleNodeDragStop())

  onMoveStart(() => c.handleMoveStart())

  onSelectionStart((event) => c.handleSelectionStart(event))

  onSelectionEnd(() => c.handleSelectionEnd())

  onNodeContextMenu(({ event, node }) => {
    event.preventDefault()
    c.handleNodeContextMenu(
      event as unknown as { clientX: number; clientY: number },
      node as CanvasEventNode,
    )
  })

  onSelectionContextMenu(({ event }) => {
    event.preventDefault()
    c.handleSelectionContextMenu(event as unknown as { clientX: number; clientY: number })
  })

  onPaneContextMenu((event) => {
    event.preventDefault()
    c.handlePaneContextMenu(event as unknown as { clientX: number; clientY: number })
  })

  return { isValidConnection: c.isValidConnection }
}
