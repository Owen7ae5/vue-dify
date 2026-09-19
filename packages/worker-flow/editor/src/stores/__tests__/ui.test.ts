import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { createUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { createWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withEditorStores>['use']['useCanvasStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

describe('ui and canvas stores', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useUiStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('opens a selector without mutating the graph', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const nodeCount = workflow.nodes.length
    const start = workflow.nodes[0]!

    canvas.openSelector(start.id)

    expect(canvas.selector.open).toBe(true)
    expect(canvas.selector.sourceId).toBe(start.id)
    expect(workflow.nodes).toHaveLength(nodeCount)
    expect('selector' in workflow).toBe(false)
    expect('clickedNodeId' in workflow).toBe(false)
  })

  it('opens an edge menu and closes other menus', () => {
    const canvas = useCanvasStore()
    const edge = useWorkflowStore().edges[0]!

    canvas.openPaneMenu({ x: 1, y: 2, flowX: 3, flowY: 4 })
    canvas.openEdgeMenu(edge.id, { x: 40, y: 80 })

    expect(canvas.paneMenu).toBeNull()
    expect(canvas.selector.open).toBe(false)
    expect(canvas.edgeMenu).toEqual({ edgeId: edge.id, x: 40, y: 80 })

    canvas.closeMenus()
    expect(canvas.edgeMenu).toBeNull()
  })

  it('keeps clicked chrome coordinated when graph-actions selects a node', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const start = workflow.nodes[0]!

    ui.selectNode(start.id)
    expect(ui.selectedNodeId).toBe(start.id)
    expect(canvas.clickedNodeId).toBeNull()

    useGraphActions().selectNode(start.id)
    expect(ui.selectedNodeId).toBe(start.id)
    expect(canvas.clickedNodeId).toBe(start.id)
  })

  it('drops edge add hover when the pointer moves onto a node', () => {
    const canvas = useCanvasStore()
    const workflow = useWorkflowStore()
    const edge = workflow.edges[0]!
    const start = workflow.nodes[0]!

    canvas.hoverEdge(edge.id)
    expect(canvas.shouldShowEdgeAdd(edge.id)).toBe(true)

    canvas.hoverNode(start.id)
    expect(canvas.hoveredEdgeId).toBeNull()
    expect(canvas.shouldShowEdgeAdd(edge.id)).toBe(false)
  })

  it('clears a stuck edge hover when the pointer is not on the edge', () => {
    const canvas = useCanvasStore()
    const edge = useWorkflowStore().edges[0]!

    canvas.hoverEdge(edge.id)
    canvas.clearPointerHover()
    expect(canvas.hoveredEdgeId).toBeNull()
    expect(canvas.shouldShowEdgeAdd(edge.id)).toBe(false)
  })

  it('starts a pane candidate without inserting, then places or cancels it', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const nodeCount = workflow.nodes.length

    actions.startCandidate(BlockEnum.LLM, { x: 12, y: 24 })

    expect(canvas.candidate).toEqual({ type: BlockEnum.LLM, x: 12, y: 24 })
    expect(canvas.selector.open).toBe(false)
    expect(workflow.nodes).toHaveLength(nodeCount)

    actions.cancelCandidate()
    expect(canvas.candidate).toBeNull()
    expect(workflow.nodes).toHaveLength(nodeCount)

    actions.startCandidate(BlockEnum.LLM, { x: 12, y: 24 })
    const focusSeq = ui.focusSeq
    actions.addNodeAt(BlockEnum.LLM, { x: 400, y: 180 })

    expect(canvas.candidate).toBeNull()
    expect(workflow.nodes).toHaveLength(nodeCount + 1)
    expect(workflow.nodes.at(-1)?.data.type).toBe(BlockEnum.LLM)
    expect(workflow.nodes.at(-1)?.position).toEqual({ x: 400, y: 180 })
    expect(ui.selectedNodeId).toBeNull()
    expect(ui.focusSeq).toBe(focusSeq)
  })

  it('Insert Note 先关栏，不清 Click', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.selectNode(start!.id)
    expect(ui.panelOpen).toBe(true)
    const clickId = canvas.clickedNodeId

    actions.startCandidate(BlockEnum.Note, { x: 8, y: 16 })

    expect(canvas.candidate?.type).toBe(BlockEnum.Note)
    expect(ui.panelOpen).toBe(false)
    expect(canvas.clickedNodeId).toBe(clickId)
  })

  it('starts a note candidate without inserting, then places it without opening the panel', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const nodeCount = workflow.nodes.length

    actions.startCandidate(BlockEnum.Note, { x: 8, y: 16 })

    expect(canvas.candidate).toEqual({ type: BlockEnum.Note, x: 8, y: 16 })
    expect(workflow.nodes).toHaveLength(nodeCount)

    const focusSeq = ui.focusSeq
    actions.addNodeAt(BlockEnum.Note, { x: 40, y: 60 })

    expect(canvas.candidate).toBeNull()
    expect(workflow.nodes).toHaveLength(nodeCount + 1)
    expect(workflow.nodes.at(-1)?.data.type).toBe(BlockEnum.Note)
    expect(workflow.nodes.at(-1)?.position).toEqual({ x: 40, y: 60 })
    expect(ui.panelOpen).toBe(false)
    expect(ui.selectedNodeId).toBe(workflow.nodes.at(-1)?.id)
    expect(canvas.clickedNodeId).toBe(workflow.nodes.at(-1)?.id)
    expect(workflow.nodes.at(-1)?.selected).toBe(true)
    expect(ui.suppressPaneClick).toBe(true)
    expect(ui.focusSeq).toBe(focusSeq)
  })

  it('opens a pane selector next to an operator anchor without inserting', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const nodeCount = workflow.nodes.length

    actions.openPaneSelector({
      x: 40,
      y: 80,
      flowX: 0,
      flowY: 0,
      anchor: { x: 16, y: 200, width: 44, height: 200, placement: 'right', offset: 8 },
    })

    expect(canvas.selector.open).toBe(true)
    expect(canvas.selector.mode).toBe('on-pane')
    expect(canvas.selector.anchor?.width).toBe(44)
    expect(workflow.nodes).toHaveLength(nodeCount)
  })

  it('toggles the minimap without mutating the graph', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const nodeCount = workflow.nodes.length

    expect(canvas.showMiniMap).toBe(true)
    canvas.toggleMiniMap()
    expect(canvas.showMiniMap).toBe(false)
    expect(workflow.nodes).toHaveLength(nodeCount)
  })

  it('opens change history without mutating the graph', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const nodeCount = workflow.nodes.length

    canvas.toggleHistory()
    expect(canvas.historyOpen).toBe(true)
    canvas.toggleHistory()
    expect(canvas.historyOpen).toBe(false)
    expect(workflow.nodes).toHaveLength(nodeCount)

    canvas.toggleHistory()
    canvas.closeMenus()
    expect(canvas.historyOpen).toBe(false)
  })

  it('opens the operator more menu without mutating the graph', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const nodeCount = workflow.nodes.length

    canvas.toggleOperatorMore()
    expect(canvas.operatorMoreOpen).toBe(true)
    canvas.toggleHistory()
    expect(canvas.operatorMoreOpen).toBe(false)
    expect(canvas.historyOpen).toBe(true)

    canvas.toggleOperatorMore()
    expect(canvas.historyOpen).toBe(false)
    expect(canvas.operatorMoreOpen).toBe(true)
    canvas.closeMenus()
    expect(canvas.operatorMoreOpen).toBe(false)
    expect(workflow.nodes).toHaveLength(nodeCount)
  })

  it('setClipboard 写入剪贴板', () => {
    const ui = useUiStore()
    const workflow = useWorkflowStore()
    const clip = { nodes: workflow.nodes.slice(0, 1), edges: [] }
    ui.setClipboard(clip)
    expect(ui.clipboard?.nodes).toHaveLength(1)
    ui.setClipboard(null)
    expect(ui.clipboard).toBeNull()
  })

  it('beginCapture / endCapture 切换截图标志', () => {
    const canvas = useCanvasStore()
    expect(canvas.capturingCanvas).toBe(false)
    canvas.beginCapture()
    expect(canvas.capturingCanvas).toBe(true)
    canvas.endCapture()
    expect(canvas.capturingCanvas).toBe(false)
  })

  it('requestApplyViewport 暂停视口裁剪，endCanvasRelayout 恢复', () => {
    const ui = useUiStore()
    ui.endCanvasRelayout()
    expect(ui.relayoutingCanvas).toBe(false)
    ui.requestApplyViewport()
    expect(ui.relayoutingCanvas).toBe(true)
    ui.endCanvasRelayout()
    expect(ui.relayoutingCanvas).toBe(false)
  })

  it('requestFitView 暂停视口裁剪，endCanvasRelayout 恢复', () => {
    const ui = useUiStore()
    ui.endCanvasRelayout()
    const seq = ui.fitViewSeq
    ui.requestFitView()
    expect(ui.fitViewSeq).toBe(seq + 1)
    expect(ui.relayoutingCanvas).toBe(true)
    ui.endCanvasRelayout()
    expect(ui.relayoutingCanvas).toBe(false)
  })

  it('requestZoomTo 记录目标倍数并递增序号', () => {
    const ui = useUiStore()
    const seq = ui.zoomToSeq
    ui.requestZoomTo(0.5)
    expect(ui.zoomToSeq).toBe(seq + 1)
    expect(ui.zoomToTarget).toBe(0.5)
  })

  it('clamps the node panel width against reserved canvas and chrome slot', () => {
    const ui = useUiStore()
    expect(ui.nodePanelWidth).toBe(400)

    ui.setNodePanelWidth(2000, 2000, false)
    expect(ui.nodePanelWidth).toBe(1600)

    ui.setNodePanelWidth(1400, 2000, true)
    expect(ui.nodePanelWidth).toBe(1200)

    ui.setNodePanelWidth(400, 1000, true)
    expect(ui.nodePanelWidth).toBe(400)
  })

  it('dockOffset 用显示宽度，打开变量槽不改用户拖过的宽度', () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    ui.setEditorViewportWidth(2000)
    ui.setNodePanelWidth(1400, 2000, false)
    expect(ui.dockOffset).toBe(0)

    useGraphActions().selectNode(start!.id)
    expect(ui.nodePanelOpen).toBe(true)
    expect(ui.nodePanelWidth).toBe(1400)
    expect(ui.dockOffset).toBe(1400)
    expect(ui.dockPanes.spacer + ui.dockPanes.node).toBe(2000)

    ui.toggleVariablesOpen()
    expect(ui.nodePanelWidth).toBe(1400)
    expect(ui.dockPanes.node).toBe(1200)
    expect(ui.dockOffset).toBe(1600)
    expect(ui.dockPanes.spacer + ui.dockPanes.node + ui.dockPanes.chrome).toBe(2000)
  })

  it('视口变窄只压显示宽，变宽后回到用户拖过的宽度', () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    ui.setEditorViewportWidth(2000)
    ui.setNodePanelWidth(1400, 2000, false)
    useGraphActions().selectNode(start!.id)
    expect(ui.dockPanes.node).toBe(1400)

    ui.setEditorViewportWidth(1000)
    expect(ui.nodePanelWidth).toBe(1400)
    expect(ui.dockPanes.node).toBe(600)

    ui.setEditorViewportWidth(2000)
    expect(ui.nodePanelWidth).toBe(1400)
    expect(ui.dockPanes.node).toBe(1400)
  })

  it('拖栏时 dockOffset 跟手，不改已经记住的节点栏宽', () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    ui.setEditorViewportWidth(2000)
    useGraphActions().selectNode(start!.id)
    expect(ui.dockOffset).toBe(400)

    ui.setLiveNodePanelWidth(720)
    expect(ui.nodePanelWidth).toBe(400)
    expect(ui.dockOffset).toBe(720)

    ui.setLiveNodePanelWidth(null)
    expect(ui.dockOffset).toBe(400)

    ui.setLiveNodePanelWidth(720)
    ui.selectNode(null)
    expect(ui.dockOffset).toBe(0)
    ui.selectNode(start!.id)
    expect(ui.dockOffset).toBe(400)
  })

  it('快捷键说明开关独立于变量面板', () => {
    const ui = useUiStore()
    ui.toggleVariablesOpen()
    ui.setShortcutsOpen(true)
    expect(ui.shortcutsOpen).toBe(true)
    expect(ui.variablesOpen).toBe(true)

    ui.setShortcutsOpen(false)
    expect(ui.shortcutsOpen).toBe(false)
  })
})

describe('ui chrome timers', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('scope 停掉后不再清 notice / pane-click', () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', {})
    const scope = effectScope()
    const ui = scope.run(() => createUiStore(createWorkflowStore()))
    if (!ui) throw new Error('effectScope already stopped')
    ui.flashNotice('toast')
    ui.armPaneClickGuard()
    scope.stop()
    vi.advanceTimersByTime(3000)
    expect(ui.notice).toBe('toast')
    expect(ui.suppressPaneClick).toBe(true)
  })

  it('scope 存活时 timer 正常清 notice / pane-click', () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', {})
    const scope = effectScope()
    const ui = scope.run(() => createUiStore(createWorkflowStore()))
    if (!ui) throw new Error('effectScope already stopped')
    ui.flashNotice('toast')
    ui.armPaneClickGuard()
    vi.advanceTimersByTime(3000)
    expect(ui.notice).toBeNull()
    expect(ui.suppressPaneClick).toBe(false)
    scope.stop()
  })
})
