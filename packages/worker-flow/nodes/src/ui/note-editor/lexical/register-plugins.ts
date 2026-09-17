import { namedSignals } from '@lexical/extension'
import { createEmptyHistoryState, registerHistory } from '@lexical/history'
import { LinkNode, registerClickableLink, registerLink } from '@lexical/link'
import { ListItemNode, ListNode, registerList } from '@lexical/list'
import { registerRichText } from '@lexical/rich-text'
import { mergeRegister } from '@lexical/utils'
import type { LexicalEditor } from 'lexical'

export function registerNoteEditorPlugins(
  editor: LexicalEditor,
  options: { validateUrl: (url: string) => boolean },
) {
  if (!editor.hasNodes([LinkNode])) {
    throw new Error('LinkPlugin: LinkNode not registered on editor')
  }
  if (!editor.hasNodes([ListNode, ListItemNode])) {
    throw new Error('ListPlugin: ListNode and/or ListItemNode not registered on editor')
  }

  return mergeRegister(
    registerRichText(editor),
    registerHistory(editor, createEmptyHistoryState(), 1000),
    registerLink(
      editor,
      namedSignals({
        attributes: undefined,
        validateUrl: options.validateUrl,
      }),
    ),
    registerList(editor),
    registerClickableLink(
      editor,
      namedSignals({
        disabled: false,
        newTab: true,
      }),
    ),
  )
}
