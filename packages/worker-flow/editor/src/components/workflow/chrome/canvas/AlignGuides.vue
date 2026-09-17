<script setup lang="ts">
import { useVueFlow } from '@vue-flow/core'
import type { HelperLine } from '@mg/worker-flow-core/domain/canvas/snap'

defineProps<{
  lines: HelperLine[]
}>()

const { viewport } = useVueFlow()

function lineStyle(line: HelperLine) {
  const { x, y, zoom } = viewport.value
  const scale = zoom || 1
  if (line.axis === 'x') {
    return {
      left: `${line.value * scale + x}px`,
      top: `${line.start * scale + y}px`,
      width: '1px',
      height: `${Math.max((line.end - line.start) * scale, 1)}px`,
    }
  }
  return {
    top: `${line.value * scale + y}px`,
    left: `${line.start * scale + x}px`,
    height: '1px',
    width: `${Math.max((line.end - line.start) * scale, 1)}px`,
  }
}
</script>

<template>
  <div v-if="lines.length" class="align-guides" data-export-ignore>
    <div
      v-for="(line, index) in lines"
      :key="`${line.axis}-${line.value}-${index}`"
      class="align-guides__line"
      :style="lineStyle(line)"
    />
  </div>
</template>

<style lang="scss" scoped>
.align-guides {
  position: absolute;
  inset: 0;
  z-index: 7;
  overflow: hidden;
  pointer-events: none;

  &__line {
    position: absolute;
    background: var(--el-color-primary);
  }
}
</style>
