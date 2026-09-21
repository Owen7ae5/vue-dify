<script setup lang="ts">
import { useSlots } from 'vue'

defineProps<{
  title?: string
}>()

defineOptions({ name: 'EditorFrame' })

const slots = useSlots()
</script>

<template>
  <div class="editor-frame">
    <div v-if="title || slots.title" class="editor-frame__head">
      <span v-if="title" class="editor-frame__title">{{ title }}</span>
      <div class="editor-frame__ops">
        <slot name="title" />
      </div>
    </div>
    <div class="editor-frame__body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.editor-frame {
  overflow: hidden;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
}

.editor-frame__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
  padding: 0 8px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.editor-frame__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
}

.editor-frame__ops {
  display: flex;
  align-items: center;
  margin-left: auto;
}

.editor-frame__body {
  :deep(.el-textarea__inner) {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    box-shadow: none;
    border-radius: 0;
  }
}
</style>
