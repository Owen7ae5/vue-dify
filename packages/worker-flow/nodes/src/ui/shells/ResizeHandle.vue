<script setup lang="ts">
import { createLucideIcon } from '@lucide/vue'
import { NodeResizeControl } from '@vue-flow/node-resizer'
import type { OnResize, OnResizeStart } from '@vue-flow/node-resizer'

defineProps<{
  nodeId: string
  minWidth: number
  minHeight: number
}>()

const emit = defineEmits<{
  resizeStart: [event: OnResizeStart]
  resize: [event: OnResize]
  resizeEnd: [event: OnResizeStart]
}>()

/** Dify 原版右下角弧线；Lucide 无对应字形，经 createLucideIcon 接入。 */
const ResizeHandleIcon = createLucideIcon('resize-handle', [
  ['path', { d: 'M5.19009 11.8398C8.26416 10.6196 10.7144 8.16562 11.9297 5.08904' }],
])
</script>

<template>
  <NodeResizeControl
    :node-id="nodeId"
    position="bottom-right"
    :min-width="minWidth"
    :min-height="minHeight"
    :auto-scale="false"
    class="resize-handle nopan nowheel"
    data-resize-handle
    aria-label="调整大小"
    @resize-start="emit('resizeStart', $event)"
    @resize="emit('resize', $event)"
    @resize-end="emit('resizeEnd', $event)"
    @click.stop.prevent
  >
    <ResizeHandleIcon :size="20" :stroke-width="2" viewBox="0 0 14 14" aria-hidden="true" />
  </NodeResizeControl>
</template>

<style lang="scss" scoped>
.resize-handle.vue-flow__resize-control.handle.bottom.right {
  z-index: 8;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  width: 24px;
  height: 24px;
  padding: 0;
  left: auto;
  top: auto;
  right: 0;
  bottom: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: color-mix(in srgb, var(--el-text-color-primary) 16%, transparent);
  transform: none;
}
</style>
