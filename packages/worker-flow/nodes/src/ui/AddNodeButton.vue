<script setup lang="ts">
import { Handle, Position, useVueFlow } from '@vue-flow/core'
import { PlusIcon } from '@lucide/vue'
import { ElButton } from 'element-plus'
import { SelectorPlacement, selectorAnchorFromRect } from '@mg/worker-flow-core/domain/chrome'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'

const props = withDefaults(
  defineProps<{
    size?: 'sm'
    handleId?: string
    incoming?: boolean
    offset?: number
    placement?: 'header' | 'inline'
  }>(),
  { size: 'sm' },
)

const emit = defineEmits<{
  click: [event: MouseEvent, anchor: SelectorAnchor, handleId?: string]
  contextmenu: [event: MouseEvent]
}>()

const { endConnection } = useVueFlow()
let origin = { x: 0, y: 0 }
let dragged = false

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) {
    event.stopPropagation()
    return
  }
  origin = { x: event.clientX, y: event.clientY }
  dragged = false
  if (!props.handleId) event.stopPropagation()
}

function onContextMenu(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  emit('contextmenu', event)
}

function onPointerMove(event: PointerEvent) {
  if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 5) dragged = true
}

function onPointerUp(event: PointerEvent) {
  if (event.button !== 0 || dragged) return
  if (props.handleId) endConnection()
}

function onClick(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  if (dragged) return
  const el = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (!el) return
  emit(
    'click',
    event,
    selectorAnchorFromRect(el.getBoundingClientRect(), {
      offset: props.offset,
      placement: props.incoming ? SelectorPlacement.left : SelectorPlacement.right,
    }),
    props.handleId,
  )
}
</script>

<template>
  <ElButton
    native-type="button"
    class="add-node-btn nodrag nopan"
    :class="{
      'add-node-btn--sm': size === 'sm',
      'add-node-btn--incoming': incoming,
      'add-node-btn--header': placement === 'header',
      'add-node-btn--inline': placement === 'inline',
    }"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @click="onClick"
    @contextmenu="onContextMenu"
  >
    <Handle
      v-if="handleId"
      :id="handleId"
      :type="incoming ? 'target' : 'source'"
      :position="incoming ? Position.Left : Position.Right"
      class="add-node-btn__handle"
      data-connect-layer
    />
    <PlusIcon :size="10" :stroke-width="2.5" class="add-node-btn__plus" aria-hidden="true" />
    <span v-if="handleId" class="add-node-btn__hint" role="tooltip">
      <span><em>点击</em>添加节点</span>
      <span><em>拖拽</em>连接节点</span>
    </span>
  </ElButton>
</template>

<style lang="scss" scoped>
.add-node-btn {
  position: absolute;
  z-index: 6;
  display: none;
  align-items: center;
  justify-content: center;
  margin: 0;
  min-height: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--el-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--el-bg-color) 88%, transparent);
  cursor: pointer;
  transition: transform 0.15s ease;

  svg {
    position: relative;
    z-index: 1;
    display: block;
    pointer-events: none;
  }

  &--sm {
    top: 50%;
    right: -8px;
    width: 16px;
    height: 16px;
    transform: translateY(-50%);

    &:hover {
      transform: translateY(-50%) scale(1.25);
    }
  }

  &--sm#{&}--header {
    top: 24px;
  }

  &--sm#{&}--incoming {
    right: auto;
    left: -8px;
  }

  &--sm svg {
    width: 10px;
    height: 10px;
  }
}

.add-node-btn__plus {
  color: #fff;
}

.add-node-btn__hint {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 5px);
  z-index: 8;
  display: none;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-bg-color);
  box-shadow: var(--el-box-shadow);
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  pointer-events: none;
  transform: translateX(-50%);

  em {
    font-style: normal;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
}

.add-node-btn:hover {
  z-index: 20;
}

.add-node-btn:hover .add-node-btn__hint {
  display: flex;
}

:deep(.vue-flow__handle[data-connect-layer]) {
  position: absolute;
  z-index: 0;
  top: 0;
  left: 0;
  right: 0 !important;
  bottom: 0;
  width: 100%;
  height: 100%;
  transform: none;
  border: none;
  background: transparent;
  border-radius: 50%;
}
</style>
