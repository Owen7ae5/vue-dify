<script setup lang="ts">
import { $isLinkNode } from '@lexical/link'
import { $isListItemNode } from '@lexical/list'
import { $getSelectionStyleValueForProperty } from '@lexical/selection'
import { mergeRegister } from '@lexical/utils'
import { $getSelection, $isRangeSelection } from 'lexical'
import { useLexicalComposer } from '../lexical/composer'
import { onMounted, onUnmounted } from 'vue'
import { DEFAULT_NOTE_FONT_SIZE, useNoteEditorContext } from '../lexical/context'
import { getSelectedNode } from '../lexical/selection'

const editor = useLexicalComposer()
const store = useNoteEditorContext()

function handleFormat() {
  editor.getEditorState().read(() => {
    if (editor.isComposing()) return
    const selection = $getSelection()
    if (!$isRangeSelection(selection)) return

    const node = getSelectedNode(selection)
    store.selectedIsBold = selection.hasFormat('bold')
    store.selectedIsItalic = selection.hasFormat('italic')
    store.selectedIsStrikeThrough = selection.hasFormat('strikethrough')
    store.fontSize = $getSelectionStyleValueForProperty(
      selection,
      'font-size',
      DEFAULT_NOTE_FONT_SIZE,
    )

    const parent = node.getParent()
    if ($isLinkNode(parent)) {
      store.selectedLinkUrl = parent.getURL()
      store.selectedIsLink = true
    } else if ($isLinkNode(node)) {
      store.selectedLinkUrl = node.getURL()
      store.selectedIsLink = true
    } else {
      store.selectedLinkUrl = ''
      store.selectedIsLink = false
    }

    store.selectedIsBullet = $isListItemNode(parent) || $isListItemNode(node)
  })
}

onMounted(() => {
  document.addEventListener('selectionchange', handleFormat)
  const unregister = mergeRegister(
    editor.registerUpdateListener(() => {
      handleFormat()
    }),
  )
  onUnmounted(() => {
    document.removeEventListener('selectionchange', handleFormat)
    unregister()
  })
})
</script>

<template></template>
