<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import Ellipsis from '@mg/worker-flow-nodes/ui/Ellipsis/index.vue'
import AddNodeButton from '@mg/worker-flow-nodes/ui/AddNodeButton.vue'
import NodeMoreButton from '@mg/worker-flow-nodes/ui/NodeMoreButton.vue'
import BlockIcon from '@mg/worker-flow-nodes/ui/BlockIcon/index.vue'
import ResizeHandle from './ResizeHandle.vue'
import {
  useNodeChrome,
  useNodeValidation,
  usePreviewResize,
} from '@mg/worker-flow-nodes/ui/surface/index'
import {
  CONTAINER_BORDER,
  CONTAINER_FRAME,
  CONTAINER_HEADER_HEIGHT,
  CONTAINER_MIN_HEIGHT,
  CONTAINER_MIN_WIDTH,
} from '@mg/worker-flow-core/constants/workflow'
import { containerContentSize } from '@mg/worker-flow-core/domain/container/index'
import { getSourceHandles } from '@mg/worker-flow-core/domain/node-rules'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'
import type { CommonNodeType } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  id: string
  data: CommonNodeType
  selected?: boolean
}>()

const {
  clicked,
  adding,
  canAddNext,
  canAddPrev,
  showMore,
  onSelect,
  onAdd,
  onAddPrev,
  capabilities,
  listChildBoxes,
} = useNodeChrome(() => props.id)
const validation = useNodeValidation()
const badge = computed(() => validation.badgeOf(props.id))
const sourceHandle = computed(() => getSourceHandles(props.data)[0]?.id ?? 'source')
const canResize = computed(() => capabilities.value.containerResize)

const minSize = computed(() => containerContentSize(listChildBoxes(props.id)))
const resize = usePreviewResize(() => props.id)

function onActivate() {
  onSelect({ openPanel: !resize.consumeResizeGesture() })
}

function onAddNext(event: MouseEvent, anchor: SelectorAnchor) {
  onAdd(event, anchor, sourceHandle.value)
}

const chromeStyle = {
  padding: `${CONTAINER_FRAME}px`,
  borderWidth: `${CONTAINER_BORDER}px`,
  minWidth: `${CONTAINER_MIN_WIDTH}px`,
  minHeight: `${CONTAINER_MIN_HEIGHT}px`,
  '--container-header': `${CONTAINER_HEADER_HEIGHT}px`,
}
</script>

<template>
  <div
    class="container-node"
    :class="{
      'container-node--selected': selected,
      'container-node--clicked': clicked,
      'container-node--adding': adding,
    }"
    :style="chromeStyle"
    @click.stop="onActivate"
  >
    <ResizeHandle
      v-if="canResize"
      :node-id="id"
      :min-width="minSize.width"
      :min-height="minSize.height"
      @resize-start="resize.onResizeStart"
      @resize="resize.onResize"
      @resize-end="resize.onResizeEnd"
    />
    <Handle
      id="target"
      type="target"
      :position="Position.Left"
      class="container-node__handle"
      :style="{ top: '24px' }"
    />
    <AddNodeButton
      v-if="canAddPrev"
      placement="header"
      incoming
      handle-id="target"
      @click="onAddPrev"
    />
    <div class="container-node__header">
      <BlockIcon :type="data.type" />
      <div class="container-node__title-wrap">
        <div class="container-node__title">
          <Ellipsis>{{ data.title }}</Ellipsis>
          <span
            v-if="badge"
            class="container-node__issue"
            :class="`container-node__issue--${badge.level}`"
            :title="badge.title"
          />
        </div>
      </div>
    </div>
    <div class="container-node__body" aria-hidden="true" />
    <span v-if="data.desc" class="container-node__desc">{{ data.desc }}</span>
    <Handle
      :id="sourceHandle"
      type="source"
      :position="Position.Right"
      class="container-node__handle"
      :style="{ top: '24px' }"
    />
    <AddNodeButton
      v-if="canAddNext"
      placement="header"
      :handle-id="sourceHandle"
      @click="onAddNext"
    />
    <NodeMoreButton v-if="showMore" :node-id="id" />
  </div>
</template>

<style lang="scss" scoped>
@use './node-chrome.scss' as chrome;

.container-node {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 0;
  background: var(--el-bg-color);
  border: 1px solid transparent;
  border-radius: calc(var(--el-border-radius-base) * 1.6);
  box-shadow: var(--el-box-shadow-lighter);
  @include chrome.node-hover-chrome;
  @include chrome.node-handle;
  @include chrome.node-issue-dot;
  @include chrome.node-title-ellipsis;

  &--selected,
  &--clicked {
    border-color: var(--el-color-primary);
  }
}

.container-node__header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 8px;
  padding: 0 4px 8px;
  height: var(--container-header);
  box-sizing: border-box;
}

.container-node__body {
  flex: 1;
  min-height: 0;
  pointer-events: none;
  background-color: var(--el-bg-color-page);
  background-image: radial-gradient(
    circle,
    var(--wf-dot-color) calc(var(--wf-dot-size) / 2),
    transparent calc(var(--wf-dot-size) / 2)
  );
  background-size: var(--wf-dot-gap) var(--wf-dot-gap);
  border-radius: var(--el-border-radius-round);
}

.container-node__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  line-height: 20px;
  color: var(--el-text-color-primary);
}

.container-node__desc {
  flex-shrink: 0;
  margin-top: 8px;
  font-size: 13px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}
</style>
