<script setup lang="ts">
import { EllipsisIcon } from '@lucide/vue'
import { ElButton } from 'element-plus'
import { DEFAULT_POPOVER_OFFSET } from '@mg/worker-flow-core/domain/chrome'
import type { PopoverPlacement } from '@mg/worker-flow-core/domain/chrome'
import { useNodeChrome } from '@mg/worker-flow-nodes/ui/surface/index'

const props = withDefaults(
  defineProps<{
    nodeId: string
    placement?: PopoverPlacement
    offset?: number
  }>(),
  {
    placement: 'bottom-end',
    offset: DEFAULT_POPOVER_OFFSET,
  },
)

const { morePinned, actions } = useNodeChrome(() => props.nodeId)

function onOpen(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  const el = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (!el) return
  const rect = el.getBoundingClientRect()
  actions.toggleNodeMenu(props.nodeId, {
    x: rect.left,
    y: rect.top,
    anchor: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    placement: props.placement,
    offset: props.offset,
  })
}
</script>

<template>
  <div
    class="nodrag nopan"
    data-node-more
    data-node-more-hit
    @pointerdown.stop
    @mousedown.stop
    @click.stop
  >
    <ElButton
      native-type="button"
      class="node-more nodrag nopan"
      :class="{ 'node-more--open': morePinned }"
      data-node-more
      aria-label="更多"
      @pointerdown.stop
      @mousedown.stop
      @click="onOpen"
    >
      <EllipsisIcon :size="12" :stroke-width="2.25" aria-hidden="true" />
    </ElButton>
  </div>
</template>

<style lang="scss" scoped>
[data-node-more-hit] {
  position: absolute;
  right: var(--wf-node-more-gap);
  bottom: 100%;
  z-index: 7;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  box-sizing: border-box;
  width: 20px;
  height: calc(20px + var(--wf-node-more-gap));
  padding-bottom: var(--wf-node-more-gap);

  &:hover .node-more {
    display: flex;
  }
}

.node-more {
  display: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  min-height: 0;
  margin: 0;
  padding: 0;
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  background: color-mix(in srgb, var(--el-bg-color) 92%, transparent);
  box-shadow: var(--el-box-shadow-light);
  color: var(--el-text-color-secondary);
  cursor: pointer;

  svg {
    display: block;
    width: 12px;
    height: 12px;
    pointer-events: none;
  }

  &--open {
    display: flex;
  }

  &:hover {
    display: flex;
    color: var(--el-text-color-primary);
    background: var(--el-bg-color);
  }
}
</style>
