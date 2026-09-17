import { markSelected } from '@mg/worker-flow-core/domain/graph'
import { canAddNextFrom, canAddPrevTo } from '@mg/worker-flow-core/domain/graph'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'
import type { NodeMenuState } from '@mg/worker-flow-editor/stores/canvas/index'
import type { GraphSession } from './session'

/**
 * 视图与 Chrome 命令：选中态、菜单、选择器、抬层。
 */
export function createChromeCommands(session: GraphSession) {
  const { canvas, ui, meta, liveGraph, showGraph } = session

  /**
   * 单击对齐三种选中。Vue Flow `selected` 只走 `markSelected`，不要 `setGraph` 整表重投。
   * 已经是 Click、且 `selected` 没有要收的，就不要再 present。刚 Insert 的 Note
   * 再点进编辑时 Vue Flow 还会补一次 click；整表重挂会让 dimensions 归零、
   * 外壳 `visibility:hidden`。框选后点回 Click 目标必须仍走 `markSelected`，
   * 否则三种选中对不齐。
   */
  function selectNode(id: string | null, options?: { openPanel?: boolean }) {
    if (id) ui.armPaneClickGuard()
    const current = liveGraph()
    const marked = markSelected(current, id)
    if (id !== null && id === canvas.clickedNodeId && marked === current) {
      ui.selectNode(id, options)
      canvas.clickNode(id)
      return
    }
    showGraph(marked, id)
    ui.selectNode(id, options)
    canvas.clickNode(id)
  }

  /** 拖拽中把该根抬到 band 2。框选多于 1 个时不单独抬，避免一组里互相钻。 */
  function raiseNode(id?: string) {
    if (!ui.capabilities.nodesDraggable) return
    const dragging = id && session.boxedIds().length <= 1 ? id : null
    canvas.setDraggingNode(dragging)
    showGraph(liveGraph(), ui.selectedNodeId, dragging)
  }

  function syncLayer(_id?: string | null) {
    canvas.setDraggingNode(null)
    showGraph(liveGraph(), ui.selectedNodeId)
  }

  function releaseClick() {
    ui.clearNodeChrome()
    canvas.clickNode(null)
  }

  /** 开节点菜单前先对齐 Click，关面板。和右键同一条，避免菜单打在 B、高亮还在 A。 */
  function openNodeMenu(nodeId: string, position: Omit<NodeMenuState, 'nodeId'>) {
    if (!ui.capabilities.contextMenus) return
    selectNode(nodeId, { openPanel: false })
    canvas.openNodeMenu(nodeId, position)
  }

  function toggleNodeMenu(nodeId: string, position: Omit<NodeMenuState, 'nodeId'>) {
    if (!ui.capabilities.contextMenus) return
    if (canvas.nodeMenu?.nodeId === nodeId) {
      canvas.closeMenus()
      return
    }
    openNodeMenu(nodeId, position)
  }

  function openEdgeMenu(edgeId: string, position: { x: number; y: number }) {
    if (!ui.capabilities.contextMenus) return
    canvas.openEdgeMenu(edgeId, position)
  }

  function openSelectionMenu(position: { x: number; y: number }) {
    if (!ui.capabilities.contextMenus) return
    canvas.openSelectionMenu(position)
  }

  function openPaneMenu(position: { x: number; y: number; flowX: number; flowY: number }) {
    if (!ui.capabilities.contextMenus) return
    canvas.openPaneMenu(position)
  }

  function openSelector(
    sourceId: string,
    sourceHandle = 'source',
    position?: SelectorAnchor | { x: number; y: number },
  ) {
    if (!ui.capabilities.createNodes) return
    if (!canAddNextFrom(liveGraph(), sourceId, meta.appMode)) return
    canvas.openSelector(sourceId, sourceHandle, position)
  }

  function openBeforeSelector(
    targetId: string,
    targetHandle = 'target',
    position?: SelectorAnchor | { x: number; y: number },
  ) {
    if (!ui.capabilities.createNodes) return
    if (!canAddPrevTo(liveGraph(), targetId, meta.appMode)) return
    canvas.openBeforeSelector(targetId, targetHandle, position)
  }

  function openEdgeSelector(payload: {
    edgeId: string
    sourceId: string
    sourceHandle?: string
    targetId: string
    targetHandle?: string
    x?: number
    y?: number
    anchor?: SelectorAnchor | null
  }) {
    if (!ui.capabilities.createNodes) return
    canvas.openEdgeSelector(payload)
  }

  function openPaneSelector(position: {
    x: number
    y: number
    flowX: number
    flowY: number
    anchor?: SelectorAnchor | null
  }) {
    if (!ui.capabilities.createNodes) return
    canvas.openPaneSelector(position)
  }

  function openReplaceSelector(nodeId: string, position?: { x: number; y: number }) {
    if (!ui.capabilities.createNodes) return
    selectNode(nodeId)
    canvas.openReplaceSelector(nodeId, position)
  }

  function closeSelector() {
    canvas.closeSelector()
  }

  return {
    selectNode,
    raiseNode,
    syncLayer,
    releaseClick,
    openNodeMenu,
    toggleNodeMenu,
    openEdgeMenu,
    openSelectionMenu,
    openPaneMenu,
    openSelector,
    openBeforeSelector,
    openEdgeSelector,
    openPaneSelector,
    openReplaceSelector,
    closeSelector,
  }
}
