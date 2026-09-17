import { $isLinkNode, TOGGLE_LINK_COMMAND } from '@lexical/link'
import { INSERT_UNORDERED_LIST_COMMAND } from '@lexical/list'
import { $patchStyleText, $setBlocksType } from '@lexical/selection'
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  FORMAT_TEXT_COMMAND,
} from 'lexical'
import { tryLexicalComposer } from './composer'
import { createNoteEditorContext, syncLinkAnchor, tryNoteEditorContext } from './context'
import { getSelectedNode } from './selection'

export type NoteCommand = 'bold' | 'italic' | 'strikethrough' | 'link' | 'bullet'

export function useNoteCommands() {
  const editor = tryLexicalComposer()
  const store = tryNoteEditorContext() ?? createNoteEditorContext()

  function handleCommand(type: NoteCommand) {
    if (!editor) return
    if (type === 'bold' || type === 'italic' || type === 'strikethrough') {
      editor.dispatchCommand(FORMAT_TEXT_COMMAND, type)
      return
    }
    if (type === 'link') {
      toggleLink()
      return
    }
    toggleBullet()
  }

  function toggleLink() {
    if (!editor) return
    editor.update(() => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return

      const node = getSelectedNode(selection)
      const parent = node.getParent()
      if ($isLinkNode(parent) || $isLinkNode(node)) {
        editor.dispatchCommand(TOGGLE_LINK_COMMAND, null)
        syncLinkAnchor(store)
        return
      }

      editor.dispatchCommand(TOGGLE_LINK_COMMAND, '')
      syncLinkAnchor(store, true)
    })
  }

  function toggleBullet() {
    if (!editor) return
    if (!store.selectedIsBullet) {
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)
      return
    }
    editor.update(() => {
      const selection = $getSelection()
      if ($isRangeSelection(selection)) $setBlocksType(selection, () => $createParagraphNode())
    })
  }

  function handleFontSize(fontSize: string) {
    if (!editor) return
    editor.update(() => {
      const selection = $getSelection()
      if ($isRangeSelection(selection)) $patchStyleText(selection, { 'font-size': fontSize })
    })
  }

  function preserveSelection() {
    if (!editor) return
    editor.update(() => {
      const selection = $getSelection()
      if ($isRangeSelection(selection)) $setSelection(selection.clone())
    })
  }

  return {
    editor,
    store,
    handleCommand,
    handleFontSize,
    preserveSelection,
  }
}
