<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElPopover } from 'element-plus'
import {
  layerPopperClass,
  popoverVisible,
  virtualTrigger,
} from '@mg/worker-flow-nodes/ui/surface/index'
import { DEFAULT_POPOVER_OFFSET } from '@mg/worker-flow-core/domain/chrome'
import type { PopoverBox, PopoverPlacement } from '@mg/worker-flow-core/domain/chrome'
import { useThemeStore } from '@mg/worker-flow-editor/stores/theme/index'
import { useLayerConfig } from '@mg/worker-flow-nodes/ui/surface/index'

const props = withDefaults(
  defineProps<{
    x: number
    y: number
    anchor?: PopoverBox | null
    placement?: PopoverPlacement
    offset?: number
    ignore?: string | ((target: unknown) => boolean)
  }>(),
  { offset: DEFAULT_POPOVER_OFFSET },
)

const emit = defineEmits<{
  close: []
}>()

const theme = useThemeStore()
const { teleported } = useLayerConfig()
const visible = ref(true)

function onVisible(open: boolean) {
  visible.value = open
  if (!open) emit('close')
}

const triggerRef = computed(() => {
  const box = props.anchor
  if (box) return virtualTrigger(box)
  return virtualTrigger({ x: props.x, y: props.y })
})
</script>

<template>
  <ElPopover
    v-bind="popoverVisible(visible, onVisible)"
    virtual-triggering
    :virtual-ref="triggerRef"
    :placement="placement ?? 'bottom-start'"
    :show-arrow="false"
    :offset="offset"
    :teleported="teleported"
    :persistent="false"
    :hide-after="0"
    :show-after="0"
    trigger="click"
    width="auto"
    role="menu"
    :popper-class="layerPopperClass(theme.isDark)"
  >
    <div data-popover data-context-menu>
      <slot />
    </div>
  </ElPopover>
</template>
