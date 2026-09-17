<script setup lang="ts">
import { $generateNodesFromDOM } from '@lexical/html'
import {
  $addUpdateTag,
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $insertNodes,
  HISTORY_MERGE_TAG,
} from 'lexical'
import { NOTE_LEGACY_IMPORT_TAG, useLexicalComposer } from '../lexical/composer'
import { onMounted, onUnmounted, watch } from 'vue'
import {
  isLexicalEditorState,
  looksLikeHtml,
  normalizeEditorState,
  sameEditorState,
} from '../document/serialize'

const props = defineProps<{
  value?: string
}>()

const editor = useLexicalComposer()
/** Lexical JSON 的上次同步结果。纯文本/HTML 走 lastLegacy，不能用 normalize（会变成 ''）当已同步。 */
let lastSynced = normalizeEditorState(props.value)
let lastLegacy = ''

function markSynced(value?: string | null) {
  lastSynced = normalizeEditorState(value)
}

function currentState() {
  return normalizeEditorState(JSON.stringify(editor.getEditorState().toJSON()))
}

function importLegacy(value: string) {
  editor.update(
    () => {
      $addUpdateTag(NOTE_LEGACY_IMPORT_TAG)
      const root = $getRoot()
      root.clear()
      if (looksLikeHtml(value)) {
        const dom = new DOMParser().parseFromString(value, 'text/html')
        const nodes = $generateNodesFromDOM(editor, dom)
        if (nodes.length) {
          $insertNodes(nodes)
        } else {
          root.append($createParagraphNode())
        }
        return
      }
      const paragraph = $createParagraphNode()
      if (value) paragraph.append($createTextNode(value))
      root.append(paragraph)
    },
    { tag: HISTORY_MERGE_TAG },
  )
  lastLegacy = value
  markSynced(currentState() || lastSynced)
}

function sync(value?: string) {
  const normalized = normalizeEditorState(value)

  // 纯文本 / HTML：normalize 恒为 ''，绝不能跟 lastSynced==='' 短路，否则进编辑永远空白。
  if (!normalized && value && !isLexicalEditorState(value)) {
    if (value === lastLegacy) return
    importLegacy(value)
    return
  }

  if (normalized === lastSynced) return
  if (normalized && sameEditorState(normalized, currentState())) {
    markSynced(normalized)
    return
  }

  if (!normalized) {
    lastLegacy = ''
    // 从 read() 里把结果返回出来，而不是在回调里改闭包变量：后者会让 TS 的控制流分析
    // 在使用处仍把它看作字面量 false，从而把下面这个判断误判为恒真
    const hasContent = editor.getEditorState().read(() => !$getRoot().isEmpty())
    if (!hasContent) {
      markSynced(normalized)
      return
    }
    editor.update(
      () => {
        const root = $getRoot()
        root.clear()
        root.append($createParagraphNode())
      },
      { tag: HISTORY_MERGE_TAG },
    )
    markSynced(normalized)
    return
  }

  try {
    lastLegacy = ''
    editor.setEditorState(editor.parseEditorState(normalized), {
      tag: HISTORY_MERGE_TAG,
    })
    markSynced(normalized)
  } catch {
    lastSynced = ''
  }
}

onMounted(() => {
  const unregister = editor.registerUpdateListener(
    ({ editorState, dirtyElements, dirtyLeaves, tags }) => {
      if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return
      if (tags.has(HISTORY_MERGE_TAG)) return
      markSynced(JSON.stringify(editorState.toJSON()))
    },
  )
  onUnmounted(unregister)
})

watch(
  () => props.value,
  (value) => {
    sync(value)
  },
  { immediate: true },
)
</script>

<template></template>
