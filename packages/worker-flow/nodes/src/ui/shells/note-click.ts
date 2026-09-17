import { NODE_DRAG_THRESHOLD } from '@mg/worker-flow-core/constants/workflow'

/**
 * Note 节点壳的点击意图：第一次点选中，第二次静点才进编辑。
 * 拖拽 / 缩放不是单击，不能换 Click。
 * 不是 Lexical 编辑器内部逻辑。
 */
export const NoteClick = {
  Select: 'select',
  Edit: 'edit',
  Ignore: 'ignore',
} as const

export type NoteClick = (typeof NoteClick)[keyof typeof NoteClick]

/** 与画布 `NODE_DRAG_THRESHOLD` 对齐：手抖当单击，超过则视为拖拽。 */
export const NOTE_CLICK_DRAG_PX = NODE_DRAG_THRESHOLD

const FRAME_SELECTOR = '[data-note-drag], [data-resize-handle]'
const EDIT_SURFACE_SELECTOR = '[data-note-edit]'
/** 工具栏内色板/字号，以及传送到 body 的链接浮层。 */
const EDITOR_CHROME_SELECTOR =
  '.note-toolbar, .link-editor, .note-editor, [data-popover], .wf-layer-popper'

type Point = { x: number; y: number }
type Box = { x: number; y: number; width: number; height: number }
type Inset = { top: number; right: number; bottom: number; left: number }

/** 拖拽 / 缩放忽略；未选中则选中；已选中且静点正文才进编辑。 */
export function noteClickIntent(input: {
  selected: boolean
  resized?: boolean
  dragDistance: number
  onFrame?: boolean
  onEditSurface: boolean
  insideBorder: boolean
}): NoteClick {
  if (input.resized) return NoteClick.Ignore
  if (input.dragDistance > NOTE_CLICK_DRAG_PX) return NoteClick.Ignore
  if (!input.selected) return NoteClick.Select
  if (input.onFrame) return NoteClick.Select
  if (!input.insideBorder) return NoteClick.Select
  if (!input.onEditSurface) return NoteClick.Select
  return NoteClick.Edit
}

export function pointInsideBorder(point: Point, box: Box, border: Inset) {
  return (
    point.x >= box.x + border.left &&
    point.x < box.x + box.width - border.right &&
    point.y >= box.y + border.top &&
    point.y < box.y + box.height - border.bottom
  )
}

export function isNoteFrame(target: EventTarget | null) {
  return (
    typeof Element !== 'undefined' &&
    target instanceof Element &&
    Boolean(target.closest(FRAME_SELECTOR))
  )
}

export function isNoteEditSurface(target: EventTarget | null) {
  return (
    typeof Element !== 'undefined' &&
    target instanceof Element &&
    Boolean(target.closest(EDIT_SURFACE_SELECTOR))
  )
}

export function isNoteEditorChrome(target: EventTarget | null) {
  return (
    typeof Element !== 'undefined' &&
    target instanceof Element &&
    Boolean(target.closest(EDITOR_CHROME_SELECTOR))
  )
}

export function noteFrameFromElement(el: HTMLElement | null) {
  if (!el) return { box: null as Box | null, border: zeroInset() }
  const rect = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  return {
    box: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
    border: {
      top: Number.parseFloat(style.borderTopWidth) || 0,
      right: Number.parseFloat(style.borderRightWidth) || 0,
      bottom: Number.parseFloat(style.borderBottomWidth) || 0,
      left: Number.parseFloat(style.borderLeftWidth) || 0,
    },
  }
}

export function resolveNoteClick(
  event: { clientX: number; clientY: number; target: EventTarget | null },
  press: Point,
  input: { selected: boolean; resized: boolean; root: HTMLElement | null },
): NoteClick {
  const frame = noteFrameFromElement(input.root)
  return noteClickIntent({
    selected: input.selected,
    resized: input.resized,
    dragDistance: Math.hypot(event.clientX - press.x, event.clientY - press.y),
    onFrame: isNoteFrame(event.target),
    onEditSurface: isNoteEditSurface(event.target),
    insideBorder: Boolean(
      frame.box &&
      pointInsideBorder({ x: event.clientX, y: event.clientY }, frame.box, frame.border),
    ),
  })
}

function zeroInset(): Inset {
  return { top: 0, right: 0, bottom: 0, left: 0 }
}
