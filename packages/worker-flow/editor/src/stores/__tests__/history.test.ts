import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HistoryEvent } from '@mg/worker-flow-core/domain/history'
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

  it('undoes and redoes an add-node snapshot', () => {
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

  it('records title edits and coalesces a typing burst into one undo step', () => {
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

  it('does not record ordinary panel config fields', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    const count = history.historyCount

    actions.updateNodeData(
      llm!.id,
      { model: { provider: 'openai', name: 'gpt-4', mode: 'chat' } },
      BlockEnum.LLM,
    )
    expect(canvas.nodes.find((node) => node.id === llm!.id)?.data).toMatchObject({
      model: { provider: 'openai', name: 'gpt-4' },
    })
    expect(history.historyCount).toBe(count)

    // title 混着配置字段一起改也不记——补丁不限于 title/desc 时跳过
    actions.updateNodeData(
      llm!.id,
      { title: 'mixed', model: { provider: 'x', name: 'y', mode: 'chat' } },
      BlockEnum.LLM,
    )
    expect(history.historyCount).toBe(count)
  })

  it('does not record note body text; non-text note fields still record', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()

    actions.addNoteAt({ x: 80, y: 80 })
    const note = canvas.nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    const count = history.historyCount

    // 正文（打字路径同款补丁）不进工作流历史，Lexical 自管 undo
    actions.updateNodeData(note!.id, { text: 'hello' }, BlockEnum.Note)
    expect(canvas.nodes.find((node) => node.id === note!.id)?.data).toMatchObject({
      text: 'hello',
    })
    expect(history.historyCount).toBe(count)

    actions.updateNodeData(note!.id, { theme: 'cyan' }, BlockEnum.Note)
    expect(history.historyCount).toBe(count + 1)
    expect(history.historyEntries[0]?.event).toBe(HistoryEvent.NoteChange)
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

  it('undo is not polluted by in-place edits after the snapshot', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!
    const beforeTitle = start.data.title
    const beforeWidth = start.width

    actions.updateNodeData(start.id, { title: 'recorded' })
    // 快照必须深拷贝：之后的就地补丁不能改穿已入栈的前态
    actions.beginPreview()
    actions.previewNodeSize(start.id, (start.width ?? 100) + 40, start.height ?? 100)
    actions.commitPreview()

    history.undo()
    expect(canvas.nodes[0]?.width).toBe(beforeWidth)
    expect(canvas.nodes[0]?.data.title).toBe('recorded')
    history.undo()
    expect(canvas.nodes[0]?.data.title).toBe(beforeTitle)
  })

  it('undo stays correct when later records reuse frozen nodes (delta clone)', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)!
    const startTitle = start.data.title
    const llmDesc = llm.data.desc

    // 不同事件不合并：R2 对 R1 做增量克隆，未变的 start 复用 R1 的冻结对象。
    // 两次 undo 必须各自恢复——共享冻结对象不能改穿任何一条记录。
    actions.updateNodeData(start.id, { title: 'start-T1' })
    actions.updateNodeData(llm.id, { desc: 'llm-D2' })
    expect(history.historyCount).toBe(2)

    history.undo()
    expect(canvas.nodes.find((node) => node.id === llm.id)?.data.desc).toBe(llmDesc)
    expect(canvas.nodes[0]?.data.title).toBe('start-T1')

    history.undo()
    expect(canvas.nodes[0]?.data.title).toBe(startTitle)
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

  it('jump N 步只 restore 一次，落到目标快照', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const startId = canvas.nodes[0]!.id
    const before = canvas.nodes.length

    actions.addNodeAfter(BlockEnum.LLM, startId)
    actions.addNodeAfter(BlockEnum.Code, startId)
    actions.addNodeAfter(BlockEnum.HttpRequest, startId)
    expect(canvas.nodes.length).toBe(before + 3)
    expect(history.historyCount).toBeGreaterThanOrEqual(3)

    actions.jumpHistory(-2)
    expect(canvas.nodes.length).toBe(before + 1)
    expect(history.canRedo).toBe(true)

    actions.jumpHistory(2)
    expect(canvas.nodes.length).toBe(before + 3)
    expect(history.canRedo).toBe(false)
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

  it('only merges same-event data edits inside the 500ms window', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!

    actions.updateNodeData(start.id, { title: 'burst-1' })
    const count = history.historyCount

    // 窗口内的不同事件（删边快照）不得被并进上一条
    const snapshot = canvas.snapshot()
    history.saveStateToHistory(
      { event: HistoryEvent.EdgeDelete },
      { ...snapshot, edges: snapshot.edges.slice(1) },
    )
    expect(history.historyCount).toBe(count + 1)

    // 同种结构事件也不合并：两次快速加节点是两条 undo
    actions.addNodeAfter(BlockEnum.Code, start.id)
    actions.addNodeAfter(BlockEnum.Code, start.id)
    expect(history.historyCount).toBe(count + 3)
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

    // preview 下直接 save 也不新增历史，但已有栈保留
    const snapshot = canvas.snapshot()
    history.saveStateToHistory(
      { event: HistoryEvent.NodeDelete },
      { ...snapshot, nodes: snapshot.nodes.slice(1) },
    )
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
