import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  commandFromGraphs,
  removeEdgeCommand,
  HistoryEvent,
} from '@mg/worker-flow-core/domain/history'
import { presentGraph } from '@mg/worker-flow-core/domain/canvas'
import { BlockEnum, EditorMode } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { MAX_HISTORY } from '@mg/worker-flow-editor/stores/history'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useHistoryStore: ReturnType<typeof withEditorStores>['use']['useHistoryStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
describe('history store', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useUiStore,
      useHistoryStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('undoes and redoes an add-node command', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const before = canvas.nodes.length
    const startId = canvas.nodes[0]!.id

    actions.addNodeAfter(BlockEnum.LLM, startId)
    expect(canvas.nodes.length).toBeGreaterThan(before)
    expect(history.canUndo).toBe(true)
    const addedIds = canvas.nodes.slice(before).map((node) => node.id)

    history.undo()
    expect(canvas.nodes).toHaveLength(before)
    expect(history.canRedo).toBe(true)
    expect(addedIds.some((id) => canvas.nodes.some((node) => node.id === id))).toBe(false)

    history.redo()
    expect(canvas.nodes.length).toBeGreaterThan(before)
    expect(addedIds.every((id) => canvas.nodes.some((node) => node.id === id))).toBe(true)

    history.undo()
    expect(canvas.nodes).toHaveLength(before)
  })

  it(`keeps at most ${MAX_HISTORY} undo entries`, () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const startId = canvas.nodes[0]!.id

    for (let i = 0; i < MAX_HISTORY + 10; i++) {
      actions.addNodeAfter(BlockEnum.LLM, startId)
    }

    expect(history.historyCount).toBe(MAX_HISTORY)
    expect(history.canUndo).toBe(true)

    for (let i = 0; i < MAX_HISTORY; i++) history.undo()
    expect(history.canUndo).toBe(false)
    expect(canvas.nodes.some((node) => node.data.type === BlockEnum.LLM)).toBe(true)
  })

  it('records panel edits and coalesces a typing burst into one undo step', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!
    const beforeTitle = start.data.title

    actions.updateNodeData(start.id, { title: 'A' })
    actions.updateNodeData(start.id, { title: 'AB' })
    actions.updateNodeData(start.id, { title: 'ABC' })

    expect(history.historyCount).toBe(1)
    expect(canvas.nodes[0]?.data.title).toBe('ABC')

    history.undo()
    expect(canvas.nodes[0]?.data.title).toBe(beforeTitle)
  })

  it('undo restores the panel target, not the first boxed node', () => {
    const canvas = useWorkflowStore()
    const ui = useUiStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes.find((node) => node.data.type === BlockEnum.Start)
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(start && llm).toBeTruthy()
    actions.addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    const code = canvas.nodes.find((node) => node.data.type === BlockEnum.Code)
    expect(code).toBeTruthy()
    actions.selectNode(code!.id)
    expect(ui.selectedNodeId).toBe(code!.id)

    canvas.setGraph(
      presentGraph({
        ...canvas.graph,
        nodes: canvas.nodes.map((node) => ({
          ...node,
          selected: node.id === start!.id || node.id === llm!.id,
        })),
      }),
    )
    ui.hydrateSelection(code!.id, true)

    const beforeTitle = code!.data.title
    actions.updateNodeData(code!.id, { title: 'boxed-panel' }, BlockEnum.Code)
    history.undo()

    expect(ui.selectedNodeId).toBe(code!.id)
    expect(canvas.nodes.find((node) => node.id === code!.id)?.data.title).toBe(beforeTitle)
  })

  it('coalesces in-place node data previews into one undo step', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!
    const beforeTitle = start.data.title

    actions.beginPreview()
    actions.previewNodeData(start.id, { title: 'A' })
    actions.previewNodeData(start.id, { title: 'AB' })
    actions.commitPreview()

    expect(history.historyCount).toBe(1)
    expect(canvas.nodes[0]?.data.title).toBe('AB')

    history.undo()
    expect(canvas.nodes[0]?.data.title).toBe(beforeTitle)
  })

  it('tags history entries and jumps to a listed step', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const startId = canvas.nodes[0]!.id
    const before = canvas.nodes.length

    actions.addNodeAfter(BlockEnum.LLM, startId)
    expect(history.historyEntries.some((item) => item.event === 'NodeAdd')).toBe(true)
    expect(history.historyEntries.some((item) => item.current)).toBe(true)

    const back = history.historyEntries.find((item) => item.delta === -1)
    expect(back).toBeTruthy()
    actions.jumpHistory(back!.delta)
    expect(canvas.nodes).toHaveLength(before)
    expect(history.canRedo).toBe(true)

    actions.clearHistory()
    expect(history.historyEntries).toHaveLength(0)
    expect(history.canUndo).toBe(false)
    expect(history.canRedo).toBe(false)
    expect(canvas.nodes).toHaveLength(before)
  })

  it('skips no-op data patches instead of pushing empty history entries', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!

    const count = history.historyCount
    actions.updateNodeData(start.id, { title: start.data.title })
    expect(history.historyCount).toBe(count)
    expect(canvas.dirty).toBe(false)
  })

  it('keeps a merge-flagged command that cannot merge into the window owner', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!

    // updateNodeData 以 'merge' 记录，推开 800ms merge 窗口
    actions.updateNodeData(start.id, { title: 'burst-1' })
    const count = history.historyCount

    // 窗口内压入不可 merge 的 command（删边），不得被吞
    const before = canvas.snapshot()
    const after = {
      ...before,
      edges: before.edges.slice(1),
    }
    history.pushCommand(commandFromGraphs(before, after), { event: HistoryEvent.EdgeDelete }, true)
    expect(history.historyCount).toBe(count + 1)

    // 同样验证显式 command 构造的路径
    history.pushCommand(
      removeEdgeCommand([canvas.edges[0]!]),
      { event: HistoryEvent.EdgeDelete },
      true,
    )
    expect(history.historyCount).toBe(count + 2)
  })

  it('marks the document dirty on committed edits and clean after hydrate', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    expect(canvas.dirty).toBe(false)

    actions.addNodeAfter(BlockEnum.LLM, canvas.nodes[0]!.id)
    expect(canvas.dirty).toBe(true)

    actions.importYaml(EXAMPLE_DSL)
    expect(canvas.dirty).toBe(false)
  })

  it('stops recording and undo/redo in preview mode', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const startId = canvas.nodes[0]!.id

    actions.addNodeAfter(BlockEnum.LLM, startId)
    const beforeCount = history.historyCount
    expect(history.canUndo).toBe(true)

    ui.setEditorMode(EditorMode.Preview)
    expect(ui.capabilities.historyRecord).toBe(false)

    // preview 下直接 push 也不新增历史，但已有栈保留
    const before = canvas.snapshot()
    history.pushCommand(commandFromGraphs(before, { ...before, nodes: before.nodes.slice(1) }), {
      event: HistoryEvent.NodeDelete,
    })
    expect(history.historyCount).toBe(beforeCount)
    expect(history.canUndo).toBe(false)

    // 撤销 / 重做被禁用
    history.undo()
    history.redo()
    expect(history.historyCount).toBe(beforeCount)
    expect(history.canRedo).toBe(false)

    // 切回 edit 后功能恢复
    ui.setEditorMode(EditorMode.Edit)
    expect(history.canUndo).toBe(true)
  })
})
