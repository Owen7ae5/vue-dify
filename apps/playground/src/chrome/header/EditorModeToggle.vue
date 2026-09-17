<script setup lang="ts">
import ToolbarButton from './ToolbarButton.vue'
import { EditorMode, useWorkflowEditorMode } from '@mg/worker-flow-editor'

const { mode, setMode } = useWorkflowEditorMode()
</script>

<template>
  <div class="editor-mode-toggle" role="group" aria-label="编辑器模式">
    <ToolbarButton
      :active="mode === EditorMode.Edit"
      title="编辑模式"
      @click="setMode(EditorMode.Edit)"
    >
      编辑
    </ToolbarButton>
    <ToolbarButton
      :active="mode === EditorMode.Preview"
      title="预览模式：平移缩放与单选"
      @click="setMode(EditorMode.Preview)"
    >
      预览
    </ToolbarButton>
  </div>
</template>

<style lang="scss" scoped>
.editor-mode-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
