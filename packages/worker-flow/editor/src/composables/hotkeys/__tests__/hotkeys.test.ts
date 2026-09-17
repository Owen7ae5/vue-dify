import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withEditorStores>['use']['useCanvasStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
import {
  CHORD_IDS,
  chordLabel,
  matchChord,
  onHotkeyBlur,
  onHotkeyKeydown,
  onHotkeyKeyup,
  isTypingTarget,
  shortcutHelpItems,
  type ChordEvent,
  type HotkeyDomEvent,
} from '@mg/worker-flow-editor/composables/hotkeys/index'
import { BlockEnum, ControlMode, EditorMode } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

function event(patch: Partial<ChordEvent> & Pick<ChordEvent, 'key'>): ChordEvent {
  return {
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...patch,
  }
}

function keydown(patch: Partial<HotkeyDomEvent> & Pick<HotkeyDomEvent, 'key'>): HotkeyDomEvent {
  return {
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    code: patch.key === ' ' ? 'Space' : '',
    repeat: false,
    target: { tagName: 'DIV', isContentEditable: false, closest: () => null },
    preventDefault: vi.fn(),
    ...patch,
  }
}

describe('matchChord', () => {
  it('matches cmd/ctrl shortcuts and treats omitted modifiers as lifted', () => {
    const undo = { id: 'undo' as const, key: 'z', meta: true }
    const redo = { id: 'redo' as const, key: 'z', meta: true, shift: true }
    expect(matchChord(event({ key: 'z', metaKey: true }), undo)).toBe(true)
    expect(matchChord(event({ key: 'Z', ctrlKey: true }), undo)).toBe(true)
    expect(matchChord(event({ key: 'z', metaKey: true, shiftKey: true }), undo)).toBe(false)
    expect(matchChord(event({ key: 'z', metaKey: true, shiftKey: true }), redo)).toBe(true)
  })

  it('Delete 不带修饰键才命中，Cmd+Delete 不删节点', () => {
    const remove = { id: 'remove' as const, key: ['Backspace', 'Delete'] }
    expect(matchChord(event({ key: 'Delete' }), remove)).toBe(true)
    expect(matchChord(event({ key: 'Backspace' }), remove)).toBe(true)
    expect(matchChord(event({ key: 'Delete', metaKey: true }), remove)).toBe(false)
  })

  it('code 和弦按物理键匹配，Shift+1 的 key=! 仍命中', () => {
    const zoom100 = {
      id: 'zoom100' as const,
      key: '1',
      code: 'Digit1',
      shift: true,
    }
    expect(matchChord(event({ key: '!', code: 'Digit1', shiftKey: true }), zoom100)).toBe(true)
    expect(matchChord(event({ key: '1', code: 'Digit1', shiftKey: true }), zoom100)).toBe(true)
    expect(matchChord(event({ key: '!', code: 'Digit1' }), zoom100)).toBe(false)
    expect(matchChord(event({ key: '!', code: 'Digit2', shiftKey: true }), zoom100)).toBe(false)
  })
})

describe('chordLabel', () => {
  it('按平台格式化展示和弦，未知 id 为空', () => {
    expect(chordLabel('undo', 'mac')).toBe('⌘ Z')
    expect(chordLabel('redo', 'mac')).toBe('⌘ ⇧ Z')
    expect(chordLabel('undo', 'pc')).toBe('Ctrl Z')
    expect(chordLabel('remove', 'mac')).toBe('⌫')
    expect(chordLabel('copy', 'mac')).toBe('⌘ C')
    expect(chordLabel('zoom100', 'mac')).toBe('⇧ 1')
    expect(chordLabel('fitView', 'mac')).toBe('⌘ 1')
    expect(chordLabel('fitView', 'pc')).toBe('Ctrl 1')
    expect(chordLabel('not-a-chord')).toBe('')
  })
})

describe('shortcutHelpItems', () => {
  it('按 CHORD_IDS 给出标题和展示键，不另抄一份和弦', () => {
    const items = shortcutHelpItems('mac')
    expect(items.map((item) => item.id)).toEqual([...CHORD_IDS])
    expect(items.find((item) => item.id === 'undo')).toEqual({
      id: 'undo',
      title: '撤销',
      keys: '⌘ Z',
    })
    expect(items.find((item) => item.id === 'redo')?.keys).toBe(chordLabel('redo', 'mac'))
  })
})

describe('isTypingTarget', () => {
  it('INPUT / contenteditable 算输入，普通节点不算', () => {
    expect(isTypingTarget({ target: { tagName: 'INPUT', isContentEditable: false } })).toBe(true)
    expect(isTypingTarget({ target: { tagName: 'DIV', isContentEditable: true } })).toBe(true)
    expect(
      isTypingTarget({
        target: { tagName: 'SPAN', isContentEditable: false, closest: () => ({}) },
      }),
    ).toBe(true)
    expect(
      isTypingTarget({
        target: { tagName: 'DIV', isContentEditable: false, closest: () => null },
      }),
    ).toBe(false)
    expect(isTypingTarget({ target: null })).toBe(false)
  })
})

describe('onHotkeyKeydown', () => {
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

  function deps() {
    return { ui: useUiStore(), actions: useGraphActions() }
  }

  it('cmd+z 在有历史时 undo', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    const before = workflow.nodes.length
    actions.addNodeAfter(BlockEnum.Code, start!.id)
    expect(workflow.nodes.length).toBe(before + 1)

    onHotkeyKeydown(keydown({ key: 'z', metaKey: true }), deps())

    expect(workflow.nodes.length).toBe(before)
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(false)
  })

  it('输入框里 cmd+z 不 undo', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    const before = workflow.nodes.length
    actions.addNodeAfter(BlockEnum.Code, start!.id)

    onHotkeyKeydown(
      keydown({
        key: 'z',
        metaKey: true,
        target: { tagName: 'INPUT', isContentEditable: false, closest: () => null },
      }),
      deps(),
    )

    expect(workflow.nodes.length).toBe(before + 1)
  })

  it('Delete 删选中节点', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)

    onHotkeyKeydown(keydown({ key: 'Delete' }), deps())

    expect(workflow.nodes.some((node) => node.id === llm!.id)).toBe(false)
  })

  it('空格进入手型，keyup / blur 退出', () => {
    const ui = useUiStore()
    const context = deps()

    onHotkeyKeydown(keydown({ key: ' ' }), context)
    expect(ui.controlMode).toBe(ControlMode.Hand)
    expect(ui.spaceHand).toBe(true)

    onHotkeyKeyup({ key: ' ', code: 'Space' }, context)
    expect(ui.controlMode).toBe(ControlMode.Pointer)
    expect(ui.spaceHand).toBe(false)

    onHotkeyKeydown(keydown({ key: ' ' }), context)
    onHotkeyBlur(context)
    expect(ui.spaceHand).toBe(false)
  })

  it('Escape 关选择器并取消 candidate', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.openSelector(start!.id)
    expect(canvas.selector.open).toBe(true)

    onHotkeyKeydown(keydown({ key: 'Escape' }), deps())
    expect(canvas.selector.open).toBe(false)

    actions.startCandidate(BlockEnum.Code, { x: 12, y: 24 })
    expect(canvas.candidate).toBeTruthy()
    onHotkeyKeydown(keydown({ key: 'Escape' }), deps())
    expect(canvas.candidate).toBeNull()
  })

  it('输入框里 Escape 仍清掉选中', () => {
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.selectNode(start!.id)
    expect(ui.panelOpen).toBe(true)

    onHotkeyKeydown(
      keydown({
        key: 'Escape',
        target: { tagName: 'INPUT', isContentEditable: false, closest: () => null },
      }),
      deps(),
    )

    expect(canvas.clickedNodeId).toBeNull()
    expect(ui.panelOpen).toBe(false)
  })

  it('快捷键说明打开时 Escape 不清选中', () => {
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.selectNode(start!.id)
    ui.setShortcutsOpen(true)

    onHotkeyKeydown(keydown({ key: 'Escape' }), deps())

    expect(ui.selectedNodeId).toBe(start!.id)
    expect(ui.panelOpen).toBe(true)
  })

  it('preview 下 Delete / undo 不改图，并锁定抓手', () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    actions.selectNode(llm!.id)
    const before = workflow.nodes.length
    ui.setControlMode(ControlMode.Pointer)
    ui.setEditorMode(EditorMode.Preview)
    expect(ui.controlMode).toBe(ControlMode.Hand)
    expect(ui.capabilities.pointerMode).toBe(false)

    ui.setControlMode(ControlMode.Pointer)
    expect(ui.controlMode).toBe(ControlMode.Hand)

    onHotkeyKeydown(keydown({ key: 'Delete' }), deps())
    expect(workflow.nodes.some((node) => node.id === llm!.id)).toBe(true)
    expect(workflow.nodes.length).toBe(before)

    actions.addNodeAfter(BlockEnum.Code, llm!.id)
    expect(workflow.nodes.length).toBe(before)

    onHotkeyKeydown(keydown({ key: 'z', metaKey: true }), deps())
    expect(workflow.nodes.length).toBe(before)
    expect(ui.controlMode).toBe(ControlMode.Hand)
  })

  it('Shift+1 / Cmd+1 请求缩放到 100% 与自适应视图', () => {
    const ui = useUiStore()
    const zoomSeq = ui.zoomToSeq
    const fitSeq = ui.fitViewSeq

    onHotkeyKeydown(keydown({ key: '!', code: 'Digit1', shiftKey: true }), deps())
    expect(ui.zoomToSeq).toBe(zoomSeq + 1)
    expect(ui.zoomToTarget).toBe(1)

    onHotkeyKeydown(keydown({ key: '1', code: 'Digit1', metaKey: true }), deps())
    expect(ui.fitViewSeq).toBe(fitSeq + 1)
  })
})
