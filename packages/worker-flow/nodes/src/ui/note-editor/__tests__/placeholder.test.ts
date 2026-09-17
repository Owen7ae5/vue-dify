import { $createListItemNode, $createListNode, ListItemNode, ListNode } from '@lexical/list'
import { $createParagraphNode, $createTextNode, $getRoot, createEditor } from 'lexical'
import { describe, expect, it } from 'vitest'
import { canShowPlaceholder, isPlaceholderEditorState } from '../lexical/placeholder'

function makeEditor() {
  return createEditor({
    namespace: 'note-placeholder-test',
    nodes: [ListNode, ListItemNode],
    onError(error) {
      throw error
    },
  })
}

const DISCRETE = { discrete: true } as const

describe('canShowPlaceholder', () => {
  it('shows placeholder on a single empty paragraph', () => {
    const editor = makeEditor()
    editor.update(() => {
      $getRoot().clear().append($createParagraphNode())
    }, DISCRETE)
    expect(canShowPlaceholder(editor)).toBe(true)
    expect(isPlaceholderEditorState(editor.getEditorState())).toBe(true)
  })

  it('hides placeholder after inserting an empty bullet list', () => {
    const editor = makeEditor()
    editor.update(() => {
      const list = $createListNode('bullet')
      list.append($createListItemNode())
      $getRoot().clear().append(list)
    }, DISCRETE)
    expect(editor.getEditorState().read(() => $getRoot().getTextContent())).toBe('')
    expect(canShowPlaceholder(editor)).toBe(false)
  })

  it('hides placeholder when the paragraph has text', () => {
    const editor = makeEditor()
    editor.update(() => {
      $getRoot()
        .clear()
        .append($createParagraphNode().append($createTextNode('注释')))
    }, DISCRETE)
    expect(canShowPlaceholder(editor)).toBe(false)
  })
})
