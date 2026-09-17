import { inject, provide, reactive, type InjectionKey } from 'vue'

export const DEFAULT_NOTE_FONT_SIZE = '12px'

export type NoteEditorContext = {
  linkAnchorElement: HTMLElement | null
  linkOperatorShow: boolean
  selectedIsBold: boolean
  selectedIsItalic: boolean
  selectedIsStrikeThrough: boolean
  selectedLinkUrl: string
  selectedIsLink: boolean
  selectedIsBullet: boolean
  fontSize: string
}

const NOTE_EDITOR_CONTEXT_KEY: InjectionKey<NoteEditorContext> = Symbol('note-editor-context')

export function createNoteEditorContext(): NoteEditorContext {
  return reactive<NoteEditorContext>({
    linkAnchorElement: null,
    linkOperatorShow: false,
    selectedIsBold: false,
    selectedIsItalic: false,
    selectedIsStrikeThrough: false,
    selectedLinkUrl: '',
    selectedIsLink: false,
    selectedIsBullet: false,
    fontSize: DEFAULT_NOTE_FONT_SIZE,
  })
}

export function provideNoteEditorContext(store: NoteEditorContext) {
  provide(NOTE_EDITOR_CONTEXT_KEY, store)
}

export function tryNoteEditorContext() {
  return inject(NOTE_EDITOR_CONTEXT_KEY, null)
}

export function useNoteEditorContext() {
  const store = tryNoteEditorContext()
  if (!store) throw new Error('Missing NoteEditorProvider')
  return store
}

/** `true` 表示从当前原生选区抓锚点；传入元素则钉在该节点上；不传则关闭。 */
export function syncLinkAnchor(store: NoteEditorContext, target?: HTMLElement | true) {
  if (target instanceof HTMLElement) {
    store.linkAnchorElement = target
    return
  }
  if (target === true) {
    window.setTimeout(() => {
      const nativeSelection = window.getSelection()
      if (nativeSelection?.focusNode) {
        store.linkAnchorElement = nativeSelection.focusNode.parentElement
      }
    })
    return
  }
  store.linkAnchorElement = null
}
