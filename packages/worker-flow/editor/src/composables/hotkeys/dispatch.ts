import {
  CHORDS,
  matchChord,
  normalizeKey,
  type Chord,
  type ChordEvent,
  type ChordId,
} from './chords'
import { ControlMode } from '@mg/worker-flow-core/types/workflow'
import type { EditorCapabilities } from '@mg/worker-flow-core/domain/chrome'

export type HotkeyEvent = ChordEvent

export type HotkeyDomEvent = HotkeyEvent & {
  code?: string
  repeat?: boolean
  target?: unknown
  preventDefault: () => void
}

/** 调度只依赖它真正调用的命令，不绑整份 store / graph-actions。 */
export type HotkeyDeps = {
  ui: {
    controlMode: ControlMode
    shortcutsOpen: boolean
    capabilities: EditorCapabilities
    startSpaceHand: () => void
    stopSpaceHand: () => void
    requestZoomTo: (zoom: number) => void
    requestFitView: () => void
  }
  actions: {
    undo: () => void
    redo: () => void
    copySelected: () => void
    paste: () => unknown
    duplicateSelected: (atPointer?: boolean) => void
    removeSelected: () => void
    cancelCandidate: () => void
    selectNode: (id: string | null) => void
    closeSelector: () => void
  }
  onEscape?: () => void
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/**
 * 输入框 / Note 编辑中不抢快捷键。Escape 除外：面板标题在打字时仍要能关栏。
 * 空格切手型的 keyup / blur 必须停掉，否则焦点丢了会卡在平移模式。
 */
export function isTypingTarget(event: { target?: unknown }) {
  const target = event.target
  if (!target || typeof target !== 'object') return false
  const el = target as {
    isContentEditable?: boolean
    tagName?: string
    closest?: (selector: string) => unknown
  }
  if (el.isContentEditable) return true
  if (typeof el.tagName === 'string' && TYPING_TAGS.has(el.tagName)) return true
  return typeof el.closest === 'function' ? Boolean(el.closest('[contenteditable="true"]')) : false
}

function isHold(chord: Chord) {
  return chord.kind === 'hold'
}

function isSpaceEvent(event: { key: string; code?: string }) {
  return event.code === 'Space' || normalizeKey(event.key) === ' '
}

function matchesHold(event: HotkeyDomEvent, chord: Chord) {
  if (chord.id === 'spaceHand') {
    return (
      isSpaceEvent(event) && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
    )
  }
  return matchChord(event, chord)
}

/** 预览下仍放行的 press 和弦（导航 / 清选 / 缩放）。 */
const PREVIEW_SAFE_PRESS = new Set<ChordId>(['escape', 'copy', 'zoom100', 'zoom50', 'fitView'])

function allowsPressChord(id: ChordId, caps: EditorCapabilities) {
  if (id === 'undo' || id === 'redo') return caps.historyRecord
  if (id === 'zoom100' || id === 'zoom50' || id === 'fitView') return caps.panZoom
  if (PREVIEW_SAFE_PRESS.has(id)) return true
  if (id === 'paste' || id === 'duplicate' || id === 'remove') {
    return caps.createNodes || caps.nodesDraggable || caps.nodesConnectable
  }
  return true
}

const PRESS_RUNNERS: Record<Exclude<ChordId, 'spaceHand'>, (deps: HotkeyDeps) => void> = {
  undo: (deps) => deps.actions.undo(),
  redo: (deps) => deps.actions.redo(),
  copy: (deps) => deps.actions.copySelected(),
  paste: (deps) => {
    void deps.actions.paste()
  },
  duplicate: (deps) => deps.actions.duplicateSelected(true),
  remove: (deps) => deps.actions.removeSelected(),
  escape: (deps) => {
    deps.onEscape?.()
    deps.actions.cancelCandidate()
    deps.actions.selectNode(null)
    deps.actions.closeSelector()
  },
  zoom100: (deps) => deps.ui.requestZoomTo(1),
  zoom50: (deps) => deps.ui.requestZoomTo(0.5),
  fitView: (deps) => deps.ui.requestFitView(),
}

/** Delete 打谁由 `resolveRemoveTargets` 决定，这里只按 id 转发。 */
export function onHotkeyKeydown(event: HotkeyDomEvent, deps: HotkeyDeps) {
  if (deps.ui.shortcutsOpen) return
  const typing = isTypingTarget(event)
  const escape = CHORDS.find((chord) => chord.id === 'escape')
  if (typing && !(escape && matchChord(event, escape))) return

  const hold = CHORDS.find((chord) => isHold(chord) && matchesHold(event, chord))
  if (hold?.id === 'spaceHand') {
    if (event.repeat || deps.ui.controlMode === ControlMode.Hand) return
    if (hold.preventDefault) event.preventDefault()
    deps.ui.startSpaceHand()
    return
  }

  const press = CHORDS.find((chord) => !isHold(chord) && matchChord(event, chord))
  if (!press || press.id === 'spaceHand') return
  if (!allowsPressChord(press.id, deps.ui.capabilities)) return
  if (press.preventDefault) event.preventDefault()
  PRESS_RUNNERS[press.id](deps)
}

export function onHotkeyKeyup(event: Pick<HotkeyDomEvent, 'key' | 'code'>, deps: HotkeyDeps) {
  if (isSpaceEvent(event)) deps.ui.stopSpaceHand()
}

export function onHotkeyBlur(deps: HotkeyDeps) {
  deps.ui.stopSpaceHand()
}
