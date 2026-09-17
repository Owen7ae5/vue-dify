<script setup lang="ts">
import { LinkNode } from '@lexical/link'
import { ListItemNode, ListNode } from '@lexical/list'
import { normalizeEditorState } from '../document/serialize'
import { createNoteLexicalEditor, provideLexicalEditor } from '../lexical/composer'
import { createNoteEditorContext, provideNoteEditorContext } from '../lexical/context'
import theme from '../theme'

const props = defineProps<{
  value?: string
}>()

defineOptions({ inheritAttrs: false })

const store = createNoteEditorContext()
provideNoteEditorContext(store)

const initialConfig = {
  namespace: 'note-editor',
  nodes: [LinkNode, ListNode, ListItemNode],
  editorState: normalizeEditorState(props.value) || undefined,
  editable: false,
  theme,
  onError(error: Error) {
    throw error
  },
}

const editor = createNoteLexicalEditor(initialConfig)
provideLexicalEditor(editor)
</script>

<template>
  <slot />
</template>
