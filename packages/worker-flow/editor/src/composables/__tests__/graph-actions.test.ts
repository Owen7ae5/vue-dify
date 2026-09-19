import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NODE_WIDTH, LAYER_LIFT } from '@mg/worker-flow-core/constants/workflow'
import { usePreviewResize } from '@mg/worker-flow-nodes/ui/surface/index'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { presentGraph } from '@mg/worker-flow-core/domain/canvas'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withEditorStores>['use']['useCanvasStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useHistoryStore: ReturnType<typeof withEditorStores>['use']['useHistoryStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
const ACTION_KEYS = [
  'place',
  'addNodeAfter',
  'addNodeBefore',
  'insertOnEdge',
  'addConnectedEdge',
  'removeSelected',
  'alignSelected',
  'distributeSelected',
  'organizeNodes',
  'updateNodeData',
  'syncParentContainer',
  'raiseNode',
  'syncLayer',
  'releaseClick',
  'selectNode',
  'selectEdge',
  'openNodeMenu',
  'toggleNodeMenu',
  'openEdgeMenu',
  'openSelectionMenu',
  'openPaneMenu',
  'openSelector',
  'openBeforeSelector',
  'openEdgeSelector',
  'openPaneSelector',
  'openReplaceSelector',
  'closeSelector',
  'startCandidate',
  'cancelCandidate',
  'addNodeAt',
  'addNoteAt',
  'replaceNode',
  'promoteNode',
  'copySelected',
  'copyNode',
  'paste',
  'pasteAt',
  'duplicateSelected',
  'exportFile',
  'importYaml',
  'exportYaml',
  'resetToStart',
  'getUpstreamVars',
  'undo',
  'redo',
  'jumpHistory',
  'clearHistory',
  'beginPreview',
  'previewNodeSize',
  'previewNodeData',
  'commitPreview',
  'beginNodeDrag',
  'endNodeDrag',
] as const

describe('useGraphActions surface', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useUiStore,
      useHistoryStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('keeps the public action names callers already use', () => {
    expect(Object.keys(useGraphActions()).sort()).toEqual([...ACTION_KEYS].sort())
  })

  it('previews node size in place without recording history', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = workflow.nodes[0]!
    const beforeCount = history.historyCount
    const nextWidth = (start.width ?? 100) + 40
    const nextHeight = start.height ?? 100

    actions.previewNodeSize(start.id, nextWidth, nextHeight)

    expect(history.historyCount).toBe(beforeCount)
    expect(workflow.nodes[0]?.width).toBe(nextWidth)
    expect(workflow.nodes[0]?.height).toBe(nextHeight)
  })

  it('syncParentContainer grows the parent in place without replacing nodes', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const before = new Set(workflow.nodes.map((node) => node.id))
    actions.addNodeAt(BlockEnum.Loop, { x: 400, y: 180 })
    const loop = workflow.nodes.find(
      (node) => !before.has(node.id) && node.data.type === BlockEnum.Loop,
    )
    expect(loop).toBeTruthy()
    const start = workflow.nodes.find(
      (node) => node.parentNode === loop!.id && node.data.type === BlockEnum.LoopStart,
    )
    expect(start).toBeTruthy()
    actions.addNodeAfter(BlockEnum.Code, start!.id)
    const code = workflow.nodes.find(
      (node) => node.parentNode === loop!.id && node.data.type === BlockEnum.Code,
    )
    expect(code).toBeTruthy()

    const nodesRef = workflow.nodes
    const parent = workflow.nodes.find((node) => node.id === loop!.id)
    const prevHeight = parent?.height ?? 0
    actions.previewNodeSize(code!.id, code!.width ?? NODE_WIDTH, prevHeight + 200)
    actions.syncParentContainer(code!.id)

    expect(workflow.nodes).toBe(nodesRef)
    expect(workflow.nodes.find((node) => node.id === loop!.id)?.height).toBeGreaterThan(prevHeight)
  })

  it('commitPreview records history only when the gesture changed the graph', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = workflow.nodes[0]!
    const beforeCount = history.historyCount

    actions.beginPreview()
    actions.commitPreview()
    expect(history.historyCount).toBe(beforeCount)

    actions.beginPreview()
    start.position = { ...start.position, x: start.position.x + 10 }
    actions.commitPreview()
    expect(history.historyCount).toBe(beforeCount + 1)
  })

  it('shares one Preview snapshot across useGraphActions() calls', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const starter = useGraphActions()
    const committer = useGraphActions()
    const start = workflow.nodes[0]!
    const beforeTitle = start.data.title
    const beforeCount = history.historyCount

    expect(starter.beginPreview()).toBe(true)
    expect(committer.beginPreview()).toBe(false)
    starter.previewNodeData(start.id, { title: 'shared' })
    committer.commitPreview()

    expect(history.historyCount).toBe(beforeCount + 1)
    expect(workflow.nodes[0]?.data.title).toBe('shared')
    history.undo()
    expect(workflow.nodes[0]?.data.title).toBe(beforeTitle)
  })

  it('keeps a note after selecting another node then entering Preview', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.selectNode(start!.id)
    actions.addNoteAt({ x: 80, y: 80 })
    const note = workflow.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    const noteId = note!.id

    expect(actions.beginPreview()).toBe(true)
    const nodesBeforeEdit = workflow.nodes
    actions.selectNode(noteId, { openPanel: false })
    actions.commitPreview()

    expect(workflow.nodes).toBe(nodesBeforeEdit)
    expect(workflow.nodes.some((node) => node.id === noteId)).toBe(true)
  })

  it('collapses a box select when clicking the current Click target again', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const top = workflow.nodes.filter((node) => !node.parentNode)
    const first = top[0]!
    const second = top[1]!
    expect(top.length).toBeGreaterThanOrEqual(2)
    actions.selectNode(first.id)

    workflow.setGraph(
      presentGraph(
        {
          nodes: workflow.nodes.map((node) => ({
            ...node,
            selected: node.id === first.id || node.id === second.id,
          })),
          edges: workflow.edges,
          viewport: workflow.viewport,
        },
        [first.id, second.id],
      ),
    )
    expect(canvas.clickedNodeId).toBe(first.id)
    expect(workflow.nodes.filter((node) => node.selected)).toHaveLength(2)

    actions.selectNode(first.id)
    expect(workflow.nodes.filter((node) => node.selected).map((node) => node.id)).toEqual([
      first.id,
    ])
  })

  it('adds a note already Click-selected without opening the panel', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    actions.addNoteAt({ x: 80, y: 80 })
    const note = workflow.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    expect(canvas.clickedNodeId).toBe(note!.id)
    expect(ui.selectedNodeId).toBe(note!.id)
    expect(ui.panelOpen).toBe(false)
    expect(note!.selected).toBe(true)
    expect(ui.suppressPaneClick).toBe(true)
  })

  it('moves Click onto a new note even when another node was selected', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.selectNode(start!.id)
    expect(canvas.clickedNodeId).toBe(start!.id)
    expect(ui.panelOpen).toBe(true)

    actions.addNoteAt({ x: 80, y: 80 })
    const note = workflow.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    expect(canvas.clickedNodeId).toBe(note!.id)
    expect(ui.selectedNodeId).toBe(note!.id)
    expect(ui.panelOpen).toBe(false)
    expect(note!.selected).toBe(true)
    expect(workflow.nodes.find((node) => node.id === start!.id)?.selected).toBe(false)
    expect(ui.suppressPaneClick).toBe(true)
  })

  it('folds updateNodeData into an open Preview instead of a second history entry', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const typing = useGraphActions()
    const toolbar = useGraphActions()
    typing.addNoteAt({ x: 80, y: 80 })
    const note = workflow.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    const noteId = note!.id
    const beforeTheme = 'theme' in note!.data ? note!.data.theme : undefined
    const beforeDesc = note!.data.desc
    const beforeCount = history.historyCount

    typing.beginPreview()
    typing.previewNodeData(noteId, { desc: 'hello' })
    toolbar.updateNodeData(noteId, { theme: 'cyan' }, BlockEnum.Note)

    expect(history.historyCount).toBe(beforeCount)
    expect(workflow.nodes.find((node) => node.id === noteId)?.data).toMatchObject({
      desc: 'hello',
      theme: 'cyan',
    })

    typing.commitPreview()
    expect(history.historyCount).toBe(beforeCount + 1)

    history.undo()
    expect(workflow.nodes.find((node) => node.id === noteId)?.data).toMatchObject({
      desc: beforeDesc,
      theme: beforeTheme,
    })
  })

  it('lets nested resize finish without committing an outer Note Preview', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    actions.addNoteAt({ x: 80, y: 80 })
    const note = workflow.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    const beforeCount = history.historyCount
    const nextWidth = (note!.width ?? 240) + 40

    expect(actions.beginPreview()).toBe(true)
    actions.previewNodeData(note!.id, { desc: 'draft' })
    const resize = usePreviewResize(() => note!.id, actions)
    resize.onResizeStart()
    resize.onResize({ params: { width: nextWidth, height: note!.height ?? 88 } })
    resize.onResizeEnd()

    expect(history.historyCount).toBe(beforeCount)
    expect(workflow.nodes.find((node) => node.id === note!.id)?.width).toBe(nextWidth)
    expect(workflow.nodes.find((node) => node.id === note!.id)?.data.desc).toBe('draft')

    actions.commitPreview()
    expect(history.historyCount).toBe(beforeCount + 1)
  })

  it('selects an edge without changing node Click, panel, or lift', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes[0]!
    const edge = workflow.edges[0]!

    actions.selectNode(start.id)
    expect((workflow.nodes.find((node) => node.id === start.id)?.zIndex ?? 0) >= LAYER_LIFT).toBe(
      true,
    )

    actions.selectEdge(edge.id)
    expect(ui.selectedNodeId).toBe(start.id)
    expect(ui.panelOpen).toBe(true)
    expect(canvas.clickedNodeId).toBe(start.id)
    expect(workflow.nodes.find((node) => node.id === start.id)?.selected).toBe(true)
    expect(workflow.edges.find((item) => item.id === edge.id)?.selected).toBe(true)
    expect((workflow.nodes.find((node) => node.id === start.id)?.zIndex ?? 0) >= LAYER_LIFT).toBe(
      true,
    )
  })

  it('openNodeMenu aligns Click and closes the panel', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(start).toBeTruthy()
    expect(llm).toBeTruthy()
    actions.selectNode(start!.id)
    expect(ui.panelOpen).toBe(true)

    actions.openNodeMenu(llm!.id, { x: 12, y: 24 })
    expect(canvas.clickedNodeId).toBe(llm!.id)
    expect(ui.selectedNodeId).toBe(llm!.id)
    expect(ui.panelOpen).toBe(false)
    expect(workflow.nodes.find((node) => node.id === llm!.id)?.selected).toBe(true)
    expect(canvas.nodeMenu).toMatchObject({ nodeId: llm!.id, x: 12, y: 24 })
  })

  it('toggleNodeMenu opens like right-click and a second click only closes the menu', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(start).toBeTruthy()
    expect(llm).toBeTruthy()
    actions.selectNode(start!.id)

    actions.toggleNodeMenu(llm!.id, { x: 8, y: 16 })
    expect(canvas.clickedNodeId).toBe(llm!.id)
    expect(ui.panelOpen).toBe(false)
    expect(canvas.nodeMenu?.nodeId).toBe(llm!.id)

    actions.toggleNodeMenu(llm!.id, { x: 8, y: 16 })
    expect(canvas.nodeMenu).toBeNull()
    expect(canvas.clickedNodeId).toBe(llm!.id)
    expect(workflow.nodes.find((node) => node.id === llm!.id)?.selected).toBe(true)
  })

  it('opens an edge menu after selecting that edge', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const edge = workflow.edges[0]!

    actions.selectEdge(edge.id)
    actions.openEdgeMenu(edge.id, { x: 12, y: 24 })

    expect(workflow.edges.find((item) => item.id === edge.id)?.selected).toBe(true)
    expect(canvas.edgeMenu).toEqual({ edgeId: edge.id, x: 12, y: 24 })
  })

  it('removeSelected deletes a selected edge without removing nodes', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const edge = workflow.edges[0]!
    const nodeCount = workflow.nodes.length
    const edgeCount = workflow.edges.length
    const beforeHistory = history.historyCount

    actions.selectEdge(edge.id)
    actions.removeSelected()

    expect(workflow.edges.some((item) => item.id === edge.id)).toBe(false)
    expect(workflow.edges).toHaveLength(edgeCount - 1)
    expect(workflow.nodes).toHaveLength(nodeCount)
    expect(history.historyCount).toBe(beforeHistory + 1)
  })

  it('lights connected edges while raising a single dragged node and clears on sync', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const start = workflow.nodes[0]!
    const edge = workflow.edges.find((item) => item.source === start.id || item.target === start.id)
    expect(edge).toBeTruthy()

    actions.raiseNode(start.id)
    expect(canvas.draggingNodeId).toBe(start.id)
    expect(
      canvas.isEdgeActive({
        id: edge!.id,
        source: edge!.source,
        target: edge!.target,
      }),
    ).toBe(true)

    actions.syncLayer()
    expect(canvas.draggingNodeId).toBeNull()
    expect(
      canvas.isEdgeActive({
        id: edge!.id,
        source: edge!.source,
        target: edge!.target,
      }),
    ).toBe(false)
  })

  it('does not light drag chrome when raising inside a multi-select', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const top = workflow.nodes.filter((node) => !node.parentNode)
    expect(top.length).toBeGreaterThanOrEqual(2)
    const first = top[0]!
    const second = top[1]!

    const liveFirst = workflow.nodes.find((node) => node.id === first.id)
    const liveSecond = workflow.nodes.find((node) => node.id === second.id)
    if (liveFirst) liveFirst.selected = true
    if (liveSecond) liveSecond.selected = true

    actions.raiseNode(second.id)
    expect(canvas.draggingNodeId).toBeNull()
  })

  it('asks the canvas to fit view after organizing', () => {
    const ui = useUiStore()
    const actions = useGraphActions()
    ui.endCanvasRelayout()
    const focusSeq = ui.focusSeq
    const viewportSeq = ui.applyViewportSeq
    const fitSeq = ui.fitViewSeq

    actions.organizeNodes()
    expect(ui.fitViewSeq).toBe(fitSeq + 1)
    expect(ui.applyViewportSeq).toBe(viewportSeq)
    expect(ui.relayoutingCanvas).toBe(true)
    expect(ui.focusSeq).toBe(focusSeq)
  })

  it('asks the canvas to apply the store viewport after importing DSL', () => {
    const ui = useUiStore()
    const viewportSeq = ui.applyViewportSeq

    useGraphActions().importYaml(useGraphActions().exportYaml())
    expect(ui.applyViewportSeq).toBe(viewportSeq + 1)
  })

  it('asks the canvas to apply the store viewport after reset', () => {
    const ui = useUiStore()
    const viewportSeq = ui.applyViewportSeq

    useGraphActions().resetToStart()
    expect(ui.applyViewportSeq).toBe(viewportSeq + 1)
  })
})

/**
 * 编译期的 NodeDataPatch<K> 拦不住「id 与 K 对不上」——id 是运行时字符串。
 * 这一层 dev 断言补的正是那个缺口，因此必须有运行时测试。
 */
describe('updateNodeData 的 dev 期类型断言', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useUiStore,
      useHistoryStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  function startNode() {
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    return start!
  }

  it('expect 与节点实际 type 不符时立即抛错', () => {
    const actions = useGraphActions()
    const start = startNode()
    expect(() => actions.updateNodeData(start.id, { title: 'x' }, BlockEnum.Note)).toThrow(
      '类型不匹配',
    )
  })

  it('目标节点不存在时也抛错，而不是静默丢弃这次写入', () => {
    const actions = useGraphActions()
    expect(() => actions.updateNodeData('not-a-real-id', { title: 'x' }, BlockEnum.Start)).toThrow(
      '节点不存在',
    )
  })

  it('expect 匹配时照常写入', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const start = startNode()

    actions.updateNodeData(start.id, { title: '改过了' }, BlockEnum.Start)
    expect(workflow.nodes.find((node) => node.id === start.id)?.data.title).toBe('改过了')
  })

  it('不传 expect 时跳过校验，保持既有调用点的行为', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const start = startNode()

    actions.updateNodeData(start.id, { title: '无断言' })
    expect(workflow.nodes.find((node) => node.id === start.id)?.data.title).toBe('无断言')
  })
})

describe('useGraphActions 黄金路径', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useUiStore,
      useHistoryStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('place after / on-edge 会改图并记历史', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    const beforeNodes = workflow.nodes.length
    const beforeHistory = history.historyCount

    actions.addNodeAfter(BlockEnum.Code, start!.id)
    expect(workflow.nodes.length).toBe(beforeNodes + 1)
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(true)
    expect(history.historyCount).toBe(beforeHistory + 1)

    const edge = workflow.edges[0]
    expect(edge).toBeTruthy()
    const midCount = workflow.nodes.length
    actions.insertOnEdge(BlockEnum.HttpRequest, edge!.id)
    expect(workflow.nodes.length).toBe(midCount + 1)
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.HttpRequest)).toBe(true)
  })

  it('copySelected → paste 增加节点', async () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)
    const before = workflow.nodes.length

    actions.copySelected()
    await actions.paste()

    expect(workflow.nodes.length).toBeGreaterThan(before)
    const pasted = workflow.nodes.find(
      (node) => node.data.type === BlockEnum.LLM && node.id !== llm!.id,
    )
    expect(pasted).toBeTruthy()
    expect(canvas.clickedNodeId).toBe(pasted!.id)
    expect(ui.selectedNodeId).toBe(pasted!.id)
    expect(pasted!.selected).toBe(true)
  })

  it('多选 copySelected → paste 入图但不默认选中', async () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    const code = workflow.nodes.find((node) => node.data.type === BlockEnum.Code)
    expect(code).toBeTruthy()
    const before = workflow.nodes.length
    const sourceIds = [llm!.id, code!.id]

    workflow.setGraph(
      presentGraph(
        {
          nodes: workflow.nodes.map((node) => ({
            ...node,
            selected: sourceIds.includes(node.id),
          })),
          edges: workflow.edges,
          viewport: workflow.viewport,
        },
        sourceIds,
      ),
    )
    actions.copySelected()
    await actions.paste()

    expect(workflow.nodes.length).toBe(before + 2)
    expect(canvas.clickedNodeId).toBeNull()
    expect(ui.selectedNodeId).toBeNull()
    expect(ui.panelOpen).toBe(false)
    expect(workflow.nodes.every((node) => !node.selected)).toBe(true)
  })

  it('exportYaml → importYaml 经编排入口往返', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const yaml = actions.exportYaml()
    const snapshot = workflow.nodes.map((node) => node.data.type).sort()

    actions.addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(true)

    actions.importYaml(yaml)
    expect(workflow.nodes.map((node) => node.data.type).sort()).toEqual(snapshot)
    expect(yaml).toContain('type: start')
  })

  it('undo / redo 走 actions 而不是直接打 history store', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    const before = workflow.nodes.length

    actions.addNodeAfter(BlockEnum.Code, start!.id)
    expect(workflow.nodes.length).toBe(before + 1)
    expect(history.canUndo).toBe(true)

    actions.undo()
    expect(workflow.nodes.length).toBe(before)
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(false)

    actions.redo()
    expect(workflow.nodes.length).toBe(before + 1)
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(true)
  })

  it('addNodeBefore 插在无入边目标前方并记历史', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    actions.addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    const code = workflow.nodes.find((node) => node.data.type === BlockEnum.Code)
    expect(code).toBeTruthy()
    const beforeNodes = workflow.nodes.length
    const beforeHistory = history.historyCount

    actions.addNodeBefore(BlockEnum.HttpRequest, code!.id)

    const http = workflow.nodes.find((node) => node.data.type === BlockEnum.HttpRequest)
    expect(workflow.nodes.length).toBe(beforeNodes + 1)
    expect(http).toBeTruthy()
    expect(
      workflow.edges.some((edge) => edge.source === http!.id && edge.target === code!.id),
    ).toBe(true)
    expect(history.historyCount).toBe(beforeHistory + 1)
  })

  it('replaceNode 换类型且节点数不变', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    const before = workflow.nodes.length

    actions.replaceNode(BlockEnum.HttpRequest, llm!.id)

    expect(workflow.nodes.length).toBe(before)
    expect(workflow.nodes.find((node) => node.id === llm!.id)?.data.type).toBe(
      BlockEnum.HttpRequest,
    )
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.LLM)).toBe(false)
  })

  it('addConnectedEdge 合法则加边，非法则不动', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    const end = workflow.nodes.find((node) => node.data.type === BlockEnum.End)
    expect(start && llm && end).toBeTruthy()
    const before = workflow.edges.length

    actions.addConnectedEdge({ source: llm!.id, target: start!.id })
    expect(workflow.edges.length).toBe(before)

    actions.addConnectedEdge({ source: start!.id, target: end!.id })
    expect(workflow.edges.length).toBe(before + 1)
    expect(
      workflow.edges.some((edge) => edge.source === start!.id && edge.target === end!.id),
    ).toBe(true)
  })

  it('openBeforeSelector / openReplaceSelector 写入 canvas.selector.mode', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()

    actions.addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    const code = workflow.nodes.find((node) => node.data.type === BlockEnum.Code)
    expect(code).toBeTruthy()

    actions.openBeforeSelector(code!.id)
    expect(canvas.selector.open).toBe(true)
    expect(canvas.selector.mode).toBe('before')
    expect(canvas.selector.targetId).toBe(code!.id)

    actions.openReplaceSelector(llm!.id)
    expect(canvas.selector.open).toBe(true)
    expect(canvas.selector.mode).toBe('replace')
    expect(canvas.selector.sourceId).toBe(llm!.id)
  })

  it('copyNode → paste 增加节点', async () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    const before = workflow.nodes.length

    actions.copyNode(llm!.id)
    await actions.paste()

    expect(workflow.nodes.length).toBeGreaterThan(before)
  })

  it('duplicateSelected 不经系统剪贴板也能复制选中', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)
    const before = workflow.nodes.length

    actions.duplicateSelected()

    expect(workflow.nodes.length).toBe(before + 1)
    expect(workflow.nodes.filter((node) => node.data.type === BlockEnum.LLM)).toHaveLength(2)
  })

  it('selectEdge → removeSelected 只删边', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes[0]
    const edge = workflow.edges[0]
    expect(start).toBeTruthy()
    expect(edge).toBeTruthy()
    const nodeCount = workflow.nodes.length
    const edgeId = edge!.id

    actions.selectNode(start!.id)
    actions.selectEdge(edgeId)
    actions.removeSelected()

    expect(workflow.nodes.length).toBe(nodeCount)
    expect(workflow.nodes.some((node) => node.id === start!.id)).toBe(true)
    expect(workflow.edges.some((item) => item.id === edgeId)).toBe(false)
    expect(canvas.clickedNodeId).toBe(start!.id)
    expect(ui.selectedNodeId).toBe(start!.id)
  })

  it('copySelected / removeSelected 无框选时打 Click，不打面板目标', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    const code = workflow.nodes.find((node) => node.data.type === BlockEnum.Code)
    expect(code).toBeTruthy()

    actions.selectNode(null)
    canvas.clickNode(llm!.id)
    ui.hydrateSelection(code!.id, true)
    expect(workflow.nodes.every((node) => !node.selected)).toBe(true)

    actions.copySelected()
    expect(ui.clipboard?.nodes.map((node) => node.id)).toEqual([llm!.id])

    actions.removeSelected()
    expect(workflow.nodes.some((node) => node.id === llm!.id)).toBe(false)
    expect(workflow.nodes.some((node) => node.id === code!.id)).toBe(true)
    expect(canvas.clickedNodeId).toBeNull()
  })

  it('undo 在 Click 节点仍在图里时保留 Click，不把它对齐到恢复后的面板', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)
    actions.addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    canvas.clickNode(llm!.id)
    expect(canvas.clickedNodeId).toBe(llm!.id)

    actions.undo()
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(false)
    expect(canvas.clickedNodeId).toBe(llm!.id)
  })

  it('坏 YAML 导入失败返回 false，不抛', () => {
    const actions = useGraphActions()
    const ui = useUiStore()
    expect(actions.importYaml('not a yaml object')).toBe(false)
    expect(ui.notice).toBeTruthy()
  })

  it('beginNodeDrag → 位移 → endNodeDrag 合成一条历史', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = workflow.nodes[0]!
    const before = history.historyCount
    actions.beginNodeDrag(start.id)
    const live = workflow.nodes.find((node) => node.id === start.id)!
    live.position = { ...live.position, x: live.position.x + 40 }
    actions.endNodeDrag()
    expect(history.historyCount).toBe(before + 1)
  })
})

describe('report 与 secret 开关', () => {
  it('编排失败与 apply 各上报一条；redactSecrets 导出置空', () => {
    const events: Array<{ kind: string; name?: string }> = []
    const { use } = withEditorStores(undefined, {
      report: (event) => events.push(event),
      redactSecrets: true,
    })
    expect(use.useGraphActions().importYaml(EXAMPLE_DSL)).toBe(true)
    use.useGraphActions().addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    expect(events.some((event) => event.kind === 'timing' && event.name === 'apply')).toBe(true)

    expect(use.useGraphActions().importYaml('not-an-object')).toBe(false)
    expect(events.some((event) => event.kind === 'error' && event.name === 'importYaml')).toBe(true)

    use.useWorkflowMetaStore().setEnvironmentVariables([
      {
        id: 'token',
        name: 'TOKEN',
        value: 'super-secret',
        value_type: VarType.secret,
        description: '',
      },
    ])
    expect(use.useGraphActions().exportYaml()).not.toContain('super-secret')
  })
})
