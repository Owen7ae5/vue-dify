<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { NoteFormatBar, NoteToolbar } from '@mg/worker-flow-nodes/ui/index'
import NoteEditor from '@mg/worker-flow-nodes/ui/note-editor/ui/NoteEditor.vue'
import NoteEditorProvider from '@mg/worker-flow-nodes/ui/note-editor/ui/NoteEditorProvider.vue'

defineProps<{
  id: string
  value: string
  color: string
  selected: boolean
}>()

const emit = defineEmits<{
  color: [value: string]
  change: [next: { text: string; desc: string }]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
}>()

const editorRef = useTemplateRef<{
  beginEdit: (point?: { x: number; y: number }) => void
}>('noteEditor')

defineExpose({
  beginEdit(point?: { x: number; y: number }) {
    editorRef.value?.beginEdit(point)
  },
})
</script>

<template>
  <!--
    Provider 必须和格式条、编辑器写在同一个同步子树里。
    从 NoteNode 把它们塞进 defineAsyncComponent 的默认插槽时，
    插槽会挂在异步包装上，inject 不到 Lexical，格式按钮 canFormat 一直是 false。
  -->
  <NoteEditorProvider :value="value">
    <NoteToolbar v-if="selected" :node-id="id" :color="color" @color="emit('color', $event)">
      <NoteFormatBar />
    </NoteToolbar>
    <div
      class="note-editor-session__body-wrap nodrag nopan nowheel"
      data-note-edit
      @keydown.stop
      @keyup.stop
    >
      <NoteEditor
        ref="noteEditor"
        :value="value"
        active
        placeholder="输入注释..."
        @change="emit('change', $event)"
        @focus="emit('focus', $event)"
        @blur="emit('blur', $event)"
      />
    </div>
  </NoteEditorProvider>
</template>

<style lang="scss" scoped>
.note-editor-session__body-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  cursor: text;
  user-select: text;
}
</style>
