/**
 * 画布快捷键的唯一事实来源。调度、菜单、tooltip 都读这张表。
 * 主键是命令 id，不是按键：同一组键可以贴在不同菜单动作上（如 paste / pasteAt）。
 */
export const CHORD_IDS = [
  'undo',
  'redo',
  'copy',
  'paste',
  'duplicate',
  'remove',
  'escape',
  'spaceHand',
  'zoom100',
  'zoom50',
  'fitView',
] as const

export type ChordId = (typeof CHORD_IDS)[number]

export type ChordKind = 'press' | 'hold'

export type Chord = {
  id: ChordId
  key: string | string[]
  /** 有则按 KeyboardEvent.code 匹配（Shift+数字键 key 会变成 !/%） */
  code?: string
  meta?: boolean
  shift?: boolean
  alt?: boolean
  preventDefault?: boolean
  kind?: ChordKind
  /** 同一 id 多条和弦时，菜单 / tooltip 展示这一条 */
  display?: boolean
}

export type ChordEvent = {
  key: string
  code?: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

const CHORD_ID_SET = new Set<string>(CHORD_IDS)

export function isChordId(id: string): id is ChordId {
  return CHORD_ID_SET.has(id)
}

/**
 * 瞬时键。`kind: 'hold'` 的空格走 down/up/blur，不在按键时一次性 run。
 * 未写的修饰键视为必须抬起，避免 Cmd+Delete 误删节点。
 */
export const CHORDS: readonly Chord[] = [
  { id: 'redo', key: 'z', meta: true, shift: true, preventDefault: true, display: true },
  { id: 'undo', key: 'z', meta: true, preventDefault: true, display: true },
  { id: 'redo', key: 'y', meta: true, preventDefault: true },
  { id: 'copy', key: 'c', meta: true, preventDefault: true, display: true },
  { id: 'paste', key: 'v', meta: true, preventDefault: true, display: true },
  { id: 'duplicate', key: 'd', meta: true, preventDefault: true, display: true },
  { id: 'remove', key: ['Backspace', 'Delete'], preventDefault: true, display: true },
  { id: 'escape', key: 'Escape' },
  { id: 'spaceHand', key: ' ', kind: 'hold', preventDefault: true },
  { id: 'zoom100', key: '1', code: 'Digit1', shift: true, preventDefault: true, display: true },
  { id: 'zoom50', key: '5', code: 'Digit5', shift: true, preventDefault: true, display: true },
  { id: 'fitView', key: '1', code: 'Digit1', meta: true, preventDefault: true, display: true },
]

export function normalizeKey(key: string) {
  if (key === ' ' || key === 'Space') return ' '
  return key.length === 1 ? key.toLowerCase() : key
}

export function matchChord(event: ChordEvent, chord: Chord) {
  if (chord.code) {
    if (event.code !== chord.code) return false
  } else {
    const pressed = normalizeKey(event.key)
    const keys = (Array.isArray(chord.key) ? chord.key : [chord.key]).map(normalizeKey)
    if (!keys.includes(pressed)) return false
  }

  const meta = event.metaKey || event.ctrlKey
  if (Boolean(chord.meta) !== meta) return false
  if (Boolean(chord.shift) !== event.shiftKey) return false
  if (Boolean(chord.alt) !== event.altKey) return false
  return true
}

export function displayChord(id: ChordId) {
  return (
    CHORDS.find((chord) => chord.id === id && chord.display) ??
    CHORDS.find((chord) => chord.id === id)
  )
}

export type ChordPlatform = 'mac' | 'pc'

export function detectChordPlatform(): ChordPlatform {
  return typeof navigator !== 'undefined' && /mac/i.test(navigator.userAgent) ? 'mac' : 'pc'
}

function keyGlyph(chord: Chord) {
  const keys = Array.isArray(chord.key) ? chord.key : [chord.key]
  if (keys.some((key) => key === 'Backspace' || key === 'Delete')) return '⌫'
  const first = keys[0] ?? ''
  if (first === 'Escape') return 'Esc'
  if (first === ' ' || first === 'Space') return 'Space'
  return first.length === 1 ? first.toUpperCase() : first
}

export function formatChord(chord: Chord, platform: ChordPlatform = detectChordPlatform()) {
  const parts: string[] = []
  if (chord.meta) parts.push(platform === 'mac' ? '⌘' : 'Ctrl')
  if (chord.alt) parts.push(platform === 'mac' ? '⌥' : 'Alt')
  if (chord.shift) parts.push('⇧')
  parts.push(keyGlyph(chord))
  return parts.join(' ')
}

/** 菜单和 tooltip 用。未知 id 返回空串，避免调用方再抄一份键位。 */
export function chordLabel(id: string, platform: ChordPlatform = detectChordPlatform()) {
  if (!isChordId(id)) return ''
  const chord = displayChord(id)
  return chord ? formatChord(chord, platform) : ''
}

/** 说明弹层用的命令名。键位仍走 `chordLabel`，不要在组件里再抄一份。 */
export const CHORD_TITLES: Record<ChordId, string> = {
  undo: '撤销',
  redo: '重做',
  copy: '拷贝',
  paste: '粘贴',
  duplicate: '复制',
  remove: '删除',
  escape: '取消选中',
  spaceHand: '按住手型平移',
  zoom100: '缩放到 100%',
  zoom50: '缩放到 50%',
  fitView: '自适应视图',
}

export type ShortcutHelpItem = {
  id: ChordId
  title: string
  keys: string
}

export function shortcutHelpItems(
  platform: ChordPlatform = detectChordPlatform(),
): ShortcutHelpItem[] {
  return CHORD_IDS.map((id) => ({
    id,
    title: CHORD_TITLES[id],
    keys: chordLabel(id, platform),
  }))
}
