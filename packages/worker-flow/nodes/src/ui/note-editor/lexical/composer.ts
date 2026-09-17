import { inject, markRaw, provide, type InjectionKey } from 'vue'
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  CAN_USE_DOM,
  HISTORY_MERGE_TAG,
  createEditor,
  type CreateEditorArgs,
  type EditorState,
  type LexicalEditor,
} from 'lexical'

const LEXICAL_EDITOR_KEY: InjectionKey<LexicalEditor> = Symbol('lexical-editor')

const HISTORY_MERGE_OPTIONS = { tag: HISTORY_MERGE_TAG }

/** 遗留 HTML/纯文本导入：跳过 undo，但仍要向外 emit change 落盘。 */
export const NOTE_LEGACY_IMPORT_TAG = 'note-legacy-import'

export type InitialEditorState =
  EditorState | string | ((editor: LexicalEditor) => void) | null | undefined

export type NoteLexicalConfig = Omit<CreateEditorArgs, 'editorState'> & {
  editorState?: InitialEditorState
}

export function createNoteLexicalEditor(config: NoteLexicalConfig) {
  const editor = markRaw(
    createEditor({
      editable: config.editable,
      namespace: config.namespace,
      nodes: config.nodes,
      onError: config.onError,
      theme: config.theme,
    }),
  )
  initializeEditor(editor, config.editorState)
  return editor
}

export function provideLexicalEditor(editor: LexicalEditor) {
  provide(LEXICAL_EDITOR_KEY, editor)
}

export function tryLexicalComposer() {
  return inject(LEXICAL_EDITOR_KEY, null)
}

export function useLexicalComposer() {
  const editor = tryLexicalComposer()
  if (!editor) {
    throw new Error('useLexicalComposer: cannot find a LexicalComposer')
  }
  return editor
}

function initializeEditor(editor: LexicalEditor, initialEditorState: InitialEditorState) {
  if (initialEditorState === null) return

  if (initialEditorState === undefined) {
    editor.update(() => {
      const root = $getRoot()
      if (!root.isEmpty()) return
      const paragraph = $createParagraphNode()
      root.append(paragraph)
      const activeElement = CAN_USE_DOM ? document.activeElement : null
      if (
        $getSelection() !== null ||
        (activeElement !== null && activeElement === editor.getRootElement())
      ) {
        paragraph.select()
      }
    }, HISTORY_MERGE_OPTIONS)
    return
  }

  if (typeof initialEditorState === 'string') {
    editor.setEditorState(editor.parseEditorState(initialEditorState), HISTORY_MERGE_OPTIONS)
    return
  }

  if (typeof initialEditorState === 'function') {
    editor.update(() => {
      if ($getRoot().isEmpty()) initialEditorState(editor)
    }, HISTORY_MERGE_OPTIONS)
    return
  }

  editor.setEditorState(initialEditorState, HISTORY_MERGE_OPTIONS)
}
