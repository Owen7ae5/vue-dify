<script setup lang="ts">
import { computed } from 'vue'
import { BLOCK_ICONS } from './icons'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
const props = withDefaults(
  defineProps<{
    type: BlockEnum
    size?: 'sm' | 'md'
  }>(),
  { size: 'md' },
)

defineOptions({ name: 'BlockIcon' })

const color = computed(() => nodeRegistry.colorOf(props.type) ?? '#296dff')
const icon = computed(() => {
  const name = nodeRegistry.iconOf(props.type)
  if (!name) return BLOCK_ICONS.Circle
  return BLOCK_ICONS[name]
})
const glyph = computed(() => (props.size === 'sm' ? 12 : 14))
</script>

<template>
  <div
    class="block-icon"
    :class="size === 'sm' ? 'block-icon--sm' : 'block-icon--md'"
    :style="{ background: color }"
  >
    <component
      :is="icon"
      :size="glyph"
      :stroke-width="2"
      class="block-icon__glyph"
      aria-hidden="true"
    />
  </div>
</template>

<style lang="scss" scoped>
.block-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  &--sm {
    width: 20px;
    height: 20px;
    border-radius: 6px;
  }

  &--md {
    width: 24px;
    height: 24px;
    border-radius: 8px;
  }

  &__glyph {
    color: #fff;
  }
}
</style>
