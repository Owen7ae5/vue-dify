<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import AddNodeButton from '@mg/worker-flow-nodes/ui/AddNodeButton.vue'
import NodeMoreButton from '@mg/worker-flow-nodes/ui/NodeMoreButton.vue'
import { useNodeChrome } from '@mg/worker-flow-nodes/ui/surface/index'
import { canBeConnectionSource } from '@mg/worker-flow-core/domain/node-rules'
import type { CommonNodeType } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  id: string
  data: CommonNodeType
  selected?: boolean
}>()

const { clicked, adding, canAddNext, canAddPrev, showMore, onSelect, onAdd, onAddPrev } =
  useNodeChrome(() => props.id)
const isEnd = computed(() => !canBeConnectionSource(props.data.type))
</script>

<template>
  <div
    class="anchor-node"
    :class="{
      'anchor-node--selected': selected,
      'anchor-node--clicked': clicked,
      'anchor-node--adding': adding,
      'anchor-node--end': isEnd,
    }"
    @click.stop="onSelect()"
  >
    <Handle v-if="isEnd" id="target" type="target" :position="Position.Left" />
    <AddNodeButton v-if="canAddPrev" incoming handle-id="target" @click="onAddPrev" />
    <span class="anchor-node__mark">{{ isEnd ? '■' : '▶' }}</span>
    <Handle v-if="!isEnd" id="source" type="source" :position="Position.Right" />
    <AddNodeButton v-if="canAddNext" handle-id="source" @click="onAdd" />
    <NodeMoreButton v-if="showMore" :node-id="id" />
  </div>
</template>

<style lang="scss" scoped>
@use './node-chrome.scss' as chrome;

.anchor-node {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  background: var(--el-bg-color);
  border: 1px solid transparent;
  border-radius: 50%;
  box-shadow: var(--el-box-shadow-lighter);
  @include chrome.node-hover-chrome;
  @include chrome.node-handle;

  &--selected,
  &--clicked {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 1px var(--el-color-primary);

    &:hover {
      box-shadow:
        0 0 0 1px var(--el-color-primary),
        var(--el-box-shadow-light);
    }
  }
}

.anchor-node__mark {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}
</style>
