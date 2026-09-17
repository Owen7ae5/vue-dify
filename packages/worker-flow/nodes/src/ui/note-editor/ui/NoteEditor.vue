<script setup lang="ts">
import type { EditorState } from 'lexical'
import { $getRoot, HISTORY_MERGE_TAG } from 'lexical'
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { NOTE_LEGACY_IMPORT_TAG, useLexicalComposer } from '../lexical/composer'
import { canShowPlaceholder, isPlaceholderEditorState } from '../lexical/placeholder'
import { registerNoteEditorPlugins } from '../lexical/register-plugins'
import { isNoteHref } from '../document/render-html'
import { normalizeEditorState } from '../document/serialize'
import ContentSync from '../plugins/ContentSync.vue'
import FormatDetector from '../plugins/FormatDetector.vue'
import LinkEditor from '../plugins/LinkEditor.vue'
import NoteContentEditable from './NoteContentEditable.vue'

const props = defineProps<{
  value?: string
  placeholder?: string
  active?: boolean
}>()

const emit = defineEmits<{
  change: [next: { text: string; desc: string }]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
}>()

const editor = useLexicalComposer()
const showPlaceholder = ref(canShowPlaceholder(editor))

function validateUrl(url: string) {
  return !url || isNoteHref(url)
}

function persistState(state: EditorState) {
  const empty = isPlaceholderEditorState(state)
  emit('change', {
    text: empty ? '' : normalizeEditorState(JSON.stringify(state.toJSON())),
    desc: empty ? '' : state.read(() => $getRoot().getTextContent()),
  })
}

function caretRangeFromPoint(x: number, y: number) {
  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
  }
  // caretRangeFromPoint 虽已废弃但浏览器支持面更广，标准的 caretPositionFromPoint 作为下方兜底
  /* eslint-disable @typescript-eslint/no-deprecated */
  if (typeof doc.caretRangeFromPoint === 'function') {
    return doc.caretRangeFromPoint(x, y)
  }
  /* eslint-enable @typescript-eslint/no-deprecated */
  // DOM lib 把 caretPositionFromPoint 声明为必有，实际老浏览器可能没有，仍需运行时探测
  if (typeof doc.caretPositionFromPoint !== 'function') return null
  const pos = doc.caretPositionFromPoint(x, y)
  if (!pos) return null
  const range = doc.createRange()
  range.setStart(pos.offsetNode, pos.offset)
  range.collapse(true)
  return range
}

function applyEditable(live: boolean) {
  editor.setEditable(live)
  if (!live) editor.getRootElement()?.blur()
}

function placeCaret(x: number, y: number) {
  const root = editor.getRootElement()
  if (!root) return
  const range = caretRangeFromPoint(x, y)
  if (range && root.contains(range.startContainer)) {
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }
  root.focus({ preventScroll: true })
}

function beginEdit(point?: { x: number; y: number }) {
  applyEditable(true)
  if (point) {
    placeCaret(point.x, point.y)
    return
  }
  editor.focus()
}

watch(
  () => Boolean(props.active),
  (live) => {
    applyEditable(live)
  },
  { immediate: true, flush: 'sync' },
)

function refreshPlaceholder() {
  showPlaceholder.value = canShowPlaceholder(editor)
}

const unregister = mergeNoteListeners()
onUnmounted(unregister)

onMounted(() => {
  applyEditable(Boolean(props.active))
  refreshPlaceholder()
})

function mergeNoteListeners() {
  const unregisterPlugins = registerNoteEditorPlugins(editor, { validateUrl })
  const unregisterUpdate = editor.registerUpdateListener(
    ({ editorState, dirtyElements, dirtyLeaves, tags }) => {
      refreshPlaceholder()
      if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return
      if (tags.has(HISTORY_MERGE_TAG) && !tags.has(NOTE_LEGACY_IMPORT_TAG)) return
      persistState(editorState)
    },
  )
  const unregisterEditable = editor.registerEditableListener(() => {
    refreshPlaceholder()
  })
  return () => {
    unregisterPlugins()
    unregisterUpdate()
    unregisterEditable()
  }
}

defineExpose({ beginEdit })
</script>

<template>
  <div class="note-editor" :class="{ 'note-editor--active': props.active }">
    <NoteContentEditable
      :placeholder="props.placeholder"
      @focus="emit('focus', $event)"
      @blur="emit('blur', $event)"
    />
    <div v-if="showPlaceholder" class="note-editor__placeholder">
      {{ props.placeholder || '输入注释...' }}
    </div>
    <ContentSync :value="props.value" />
    <FormatDetector />
    <LinkEditor />
  </div>
</template>

<style lang="scss" scoped>
.note-editor {
  position: relative;
  height: 100%;
  min-height: 0;
  overflow: auto;
}

.note-editor__placeholder {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 18px;
  pointer-events: none;
}
</style>
