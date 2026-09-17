<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import Ellipsis from '@mg/worker-flow-nodes/ui/Ellipsis/index.vue'
import AddNodeButton from '@mg/worker-flow-nodes/ui/AddNodeButton.vue'
import NodeMoreButton from '@mg/worker-flow-nodes/ui/NodeMoreButton.vue'
import { useNodeChrome } from '@mg/worker-flow-nodes/ui/surface/index'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CommonNodeType } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  id: string
  data: CommonNodeType
  selected?: boolean
}>()

const { clicked, adding, canAddNext, canAddPrev, showMore, onSelect, onAdd, onAddPrev } =
  useNodeChrome(() => props.id)

const unknownType = computed(() =>
  isNodeType(props.data, BlockEnum.Unknown) ? props.data._unknownType : props.data.type,
)
</script>

<template>
  <div
    class="unknown-node"
    :class="{
      'unknown-node--selected': selected,
      'unknown-node--clicked': clicked,
      'unknown-node--adding': adding,
    }"
    @click.stop="onSelect()"
  >
    <Handle
      id="target"
      type="target"
      :position="Position.Left"
      class="unknown-node__handle"
      :style="{ top: '24px' }"
    />
    <AddNodeButton
      v-if="canAddPrev"
      placement="header"
      incoming
      handle-id="target"
      @click="onAddPrev"
    />

    <div class="unknown-node__title">
      <Ellipsis>{{ data.title }}</Ellipsis>
    </div>
    <div v-if="unknownType" class="unknown-node__type">
      <Ellipsis>{{ unknownType }}</Ellipsis>
    </div>
    <div class="unknown-node__hint">此节点类型不受支持</div>

    <Handle
      id="source"
      type="source"
      :position="Position.Right"
      class="unknown-node__handle"
      :style="{ top: '24px' }"
    />
    <AddNodeButton v-if="canAddNext" placement="header" handle-id="source" @click="onAdd" />
    <NodeMoreButton v-if="showMore" :node-id="id" />
  </div>
</template>

<style lang="scss" scoped>
@use './node-chrome.scss' as chrome;

.unknown-node {
  --node-padding: 12px;
  position: relative;
  width: var(--wf-node-width);
  min-height: var(--wf-node-height);
  padding: var(--node-padding);
  background: var(--el-fill-color);
  border: 1px dashed transparent;
  border-radius: calc(var(--el-border-radius-base) * 1.6);
  box-shadow: var(--el-box-shadow-lighter);
  @include chrome.node-hover-chrome;
  @include chrome.node-handle;

  &--selected,
  &--clicked {
    border-color: var(--el-text-color-secondary);
    box-shadow: 0 0 0 1px var(--el-text-color-secondary);

    &:hover {
      box-shadow:
        0 0 0 1px var(--el-text-color-secondary),
        var(--el-box-shadow-light);
    }
  }
}

.unknown-node__title {
  @include chrome.ellipsis;
  font-weight: 600;
  line-height: 20px;
  color: var(--el-text-color-primary);
}

.unknown-node__type {
  @include chrome.ellipsis;
  margin-top: 2px;
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
  font-family: var(--font-mono, ui-monospace, monospace);
}

.unknown-node__hint {
  margin-top: 10px;
  font-size: 12px;
  line-height: 20px;
  color: var(--el-text-color-secondary);
}
</style>
