import type { Connection } from '@vue-flow/core'
import { ref } from 'vue'
import type { ParentLockSnapshot } from '@mg/worker-flow-core/domain/canvas'
import { restoreParentLock, snapshotParentLock } from '@mg/worker-flow-core/domain/canvas'
import {
  resolveContextMenu,
  ContextMenuKind,
  selectionBounds,
} from '@mg/worker-flow-core/domain/chrome'
import { canConnect } from '@mg/worker-flow-core/domain/graph'
import { opensConfigPanel } from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CommonNodeType, WorkflowNode } from '@mg/worker-flow-core/types/workflow'
import type { BoxSelectApi } from './useBoxSelect'
import type { CanvasContext } from './canvas-context'

export type CanvasEventNode = {
  id: string
  data: CommonNodeType
  parentNode?: string
  selected?: boolean
  expandParent?: boolean
}

export type CanvasEventEdge = { id: string }

export type CanvasController = ReturnType<typeof createCanvasController>

export function createCanvasController(ctx: CanvasContext, box: BoxSelectApi) {
  const { workflow, canvas, ui, actions, snap, vueFlow } = ctx
  const { screenToFlowCoordinate } = vueFlow

  const parentLock = ref<ParentLockSnapshot | null>(null)
  let lockedParent: WorkflowNode | null = null

  function applyParentLock() {
    const lock = parentLock.value
    const parent = lockedParent
    if (!lock || !parent) return
    restoreParentLock(parent, lock)
  }

  function isValidConnection(connection: Connection) {
    return canConnect(
      { nodes: workflow.nodes, edges: workflow.edges },
      connection.source,
      connection.target,
    )
  }

  function handleConnect(connection: Connection) {
    actions.addConnectedEdge(connection)
  }

  function handlePaneClick() {
    if (box.ignoreNextPaneClick) return
    box.clickAwayFromCanvas()
  }

  function handleNodeClick(node: CanvasEventNode) {
    if (canvas.candidate) return
    const type = node.data.type
    if (type === BlockEnum.Note && !ui.capabilities.noteInteract) return
    canvas.closeMenus()
    vueFlow.nodesSelectionActive.value = false
    actions.selectNode(node.id, { openPanel: opensConfigPanel(type) })
  }

  function handleEdgeClick(edge: CanvasEventEdge) {
    actions.selectEdge(edge.id)
  }

  function handleEdgeMouseEnter(edge: CanvasEventEdge) {
    canvas.hoverEdge(edge.id)
  }

  function handleEdgeMouseLeave(edge: CanvasEventEdge) {
    if (canvas.hoveredEdgeId === edge.id) canvas.hoverEdge(null)
  }

  function handleNodeMouseEnter(node: CanvasEventNode) {
    canvas.hoverNode(node.id)
  }

  function handleNodeMouseLeave() {
    canvas.hoverNode(null)
  }

  function handleMoveStart() {
    canvas.closeMenus()
    canvas.hoverEdge(null)
  }

  function handleNodeDragStart(node: CanvasEventNode) {
    canvas.closeMenus()
    snap.begin(node.id)
    actions.beginNodeDrag(node.id)
    workflow.mutateNodeInPlace(node.id, { expandParent: false })
    const parent = node.parentNode
      ? workflow.nodes.find((item) => item.id === node.parentNode)
      : null
    parentLock.value = snapshotParentLock(parent as WorkflowNode | undefined)
    lockedParent = parent ?? null
  }

  function handleNodeDrag() {
    applyParentLock()
  }

  function handleNodeDragStop() {
    applyParentLock()
    snap.clear()
    parentLock.value = null
    lockedParent = null
    actions.endNodeDrag()
  }

  function handleSelectionStart(event: { clientX: number; clientY: number }) {
    box.onSelectionStart(event)
  }

  function handleSelectionEnd() {
    box.onSelectionEnd()
  }

  function resolveNodeMenuKind(node: CanvasEventNode) {
    return resolveContextMenu({
      at: 'node',
      selectionActive: vueFlow.nodesSelectionActive.value,
      nodeSelected: node.selected,
    })
  }

  function handleNodeContextMenu(
    event: { clientX: number; clientY: number },
    node: CanvasEventNode,
  ) {
    if (!ui.capabilities.contextMenus) return
    const kind = resolveNodeMenuKind(node)
    if (kind === ContextMenuKind.selection) {
      actions.openSelectionMenu({ x: event.clientX, y: event.clientY })
      return
    }
    actions.selectNode(node.id, { openPanel: false })
    actions.openNodeMenu(node.id, { x: event.clientX, y: event.clientY })
  }

  function resolveEdgeMenuKind() {
    return resolveContextMenu({
      at: 'edge',
      selectionActive: vueFlow.nodesSelectionActive.value,
    })
  }

  function handleEdgeContextMenu(
    event: { clientX: number; clientY: number },
    edge: CanvasEventEdge,
  ) {
    if (!ui.capabilities.contextMenus) return
    const kind = resolveEdgeMenuKind()
    if (kind === ContextMenuKind.selection) {
      actions.openSelectionMenu({ x: event.clientX, y: event.clientY })
      return
    }
    vueFlow.nodesSelectionActive.value = false
    actions.selectEdge(edge.id)
    actions.openEdgeMenu(edge.id, { x: event.clientX, y: event.clientY })
  }

  function handleSelectionContextMenu(event: { clientX: number; clientY: number }) {
    if (!ui.capabilities.contextMenus) return
    actions.openSelectionMenu({ x: event.clientX, y: event.clientY })
  }

  function resolvePaneMenuKind(flow: { x: number; y: number }) {
    return resolveContextMenu({
      at: 'pane',
      selectionActive: vueFlow.nodesSelectionActive.value,
      point: flow,
      box: selectionBounds(workflow.nodes),
    })
  }

  function handlePaneContextMenu(event: { clientX: number; clientY: number }) {
    if (canvas.candidate) {
      actions.cancelCandidate()
      return
    }
    if (!ui.capabilities.contextMenus) return
    const flow = screenToFlowCoordinate({ x: event.clientX, y: event.clientY })
    const kind = resolvePaneMenuKind(flow)
    if (kind === ContextMenuKind.selection) {
      actions.openSelectionMenu({ x: event.clientX, y: event.clientY })
      return
    }
    vueFlow.nodesSelectionActive.value = false
    actions.selectNode(null)
    actions.closeSelector()
    actions.openPaneMenu({
      x: event.clientX,
      y: event.clientY,
      flowX: flow.x,
      flowY: flow.y,
    })
  }

  return {
    isValidConnection,
    handleConnect,
    handlePaneClick,
    handleNodeClick,
    handleEdgeClick,
    handleEdgeMouseEnter,
    handleEdgeMouseLeave,
    handleNodeMouseEnter,
    handleNodeMouseLeave,
    handleMoveStart,
    handleNodeDragStart,
    handleNodeDrag,
    handleNodeDragStop,
    handleSelectionStart,
    handleSelectionEnd,
    handleNodeContextMenu,
    handleEdgeContextMenu,
    handleSelectionContextMenu,
    handlePaneContextMenu,
  }
}
