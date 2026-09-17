<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import Ellipsis from '@mg/worker-flow-nodes/ui/Ellipsis/index.vue'
import AddNodeButton from '@mg/worker-flow-nodes/ui/AddNodeButton.vue'
import NodeMoreButton from '@mg/worker-flow-nodes/ui/NodeMoreButton.vue'
import BlockIcon from '@mg/worker-flow-nodes/ui/BlockIcon/index.vue'
import { useNodeChrome, useNodeValidation } from '@mg/worker-flow-nodes/ui/surface/index'
import { getSourceHandles } from '@mg/worker-flow-core/domain/node-rules'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { NODE_WIDTH } from '@mg/worker-flow-core/constants/workflow'
import type { CommonNodeType } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  id: string
  data: CommonNodeType
  selected?: boolean
  parentNodeId?: string
}>()
const {
  actions,
  clicked,
  adding,
  canAddNext,
  canAddPrev,
  showMore,
  onSelect,
  onAdd,
  onAddPrev,
  getNodeSize,
} = useNodeChrome(() => props.id)
const root = useTemplateRef<HTMLElement>('root')
let observer: ResizeObserver | null = null

const validation = useNodeValidation()
const def = computed(() => nodeRegistry.get(props.data.type))
const hideTarget = computed(() => Boolean(def.value?.rules?.noIncoming))
const hideSource = computed(() => Boolean(def.value?.rules?.noOutgoing))
const sourceHandles = computed(() => getSourceHandles(props.data))
const isBranch = computed(() => sourceHandles.value.length > 1)
const preview = computed(() => nodeRegistry.previewOf(props.data))
const badge = computed(() => validation.badgeOf(props.id))

function syncMeasuredHeight() {
  const el = root.value
  if (!el) return
  const height = el.offsetHeight
  if (height < 1) return
  const node = getNodeSize(props.id)
  if (!node || node.height === height) return
  actions.previewNodeSize(props.id, node.width ?? NODE_WIDTH, height)
  if (props.parentNodeId) actions.syncParentContainer(props.id)
}

function addFromHandle(event: MouseEvent, anchor: SelectorAnchor, handleId?: string) {
  onAdd(event, anchor, handleId ?? sourceHandles.value[0]?.id ?? 'source')
}

watch(
  () => `${props.id}:${getNodeSize(props.id)?.height ?? ''}`,
  () => {
    void nextTick(syncMeasuredHeight)
  },
)

onMounted(() => {
  void nextTick(syncMeasuredHeight)
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(() => syncMeasuredHeight())
  if (root.value) observer.observe(root.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})
</script>

<template>
  <div
    ref="root"
    class="base-node"
    :class="{
      'base-node--selected': selected,
      'base-node--clicked': clicked,
      'base-node--adding': adding,
      'base-node--branch': isBranch,
    }"
    @click.stop="onSelect()"
  >
    <Handle
      v-if="!hideTarget"
      id="target"
      type="target"
      :position="Position.Left"
      class="base-node__handle"
      :style="{ top: '24px' }"
    />
    <AddNodeButton
      v-if="canAddPrev"
      placement="header"
      incoming
      handle-id="target"
      @click="onAddPrev"
    />

    <div class="base-node__header">
      <BlockIcon :type="data.type" />
      <div class="base-node__title-wrap">
        <div class="base-node__title">
          <Ellipsis :line-clamp="2">{{ data.title }}</Ellipsis>
          <span
            v-if="badge"
            class="base-node__issue"
            :class="`base-node__issue--${badge.level}`"
            :title="badge.title"
          />
        </div>
      </div>
    </div>

    <div v-if="preview.kind === 'chips'" class="base-node__body">
      <div v-if="!preview.items.length" class="base-node__empty">{{ preview.empty }}</div>
      <div v-for="(item, index) in preview.items" :key="`${index}-${item}`" class="base-node__chip">
        {{ item }}
      </div>
    </div>
    <div v-else-if="preview.kind === 'text' && preview.text" class="base-node__body">
      <Ellipsis :line-clamp="3" :tooltip="false">{{ preview.text }}</Ellipsis>
    </div>

    <div v-if="isBranch" class="base-node__branches">
      <div v-for="handle in sourceHandles" :key="handle.id" class="base-node__branch-row">
        <span>{{ handle.label }}</span>
        <Handle :id="handle.id" type="source" :position="Position.Right" />
        <AddNodeButton
          v-if="canAddNext"
          placement="inline"
          :handle-id="handle.id"
          @click="addFromHandle"
        />
      </div>
    </div>

    <Handle
      v-else-if="!hideSource"
      :id="sourceHandles[0]?.id ?? 'source'"
      type="source"
      :position="Position.Right"
      class="base-node__handle"
      :style="{ top: '24px' }"
    />

    <AddNodeButton
      v-if="canAddNext && !isBranch"
      placement="header"
      :handle-id="sourceHandles[0]?.id ?? 'source'"
      @click="addFromHandle"
    />
    <NodeMoreButton v-if="showMore" :node-id="id" />
    <span v-if="data.desc" class="base-node__desc">{{ data.desc }}</span>
  </div>
</template>

<style lang="scss" scoped>
@use './node-chrome.scss' as chrome;

.base-node {
  --node-padding: 12px;
  position: relative;
  display: flex;
  flex-direction: column;
  width: var(--wf-node-width);
  min-height: var(--wf-node-height);
  padding: var(--node-padding);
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
    box-shadow: 0 0 0 1px var(--el-color-primary);

    &:hover {
      box-shadow:
        0 0 0 1px var(--el-color-primary),
        var(--el-box-shadow-light);
    }
  }
}

.base-node__header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.base-node__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  line-height: 20px;
  color: var(--el-text-color-primary);
}

.base-node__desc {
  flex-shrink: 0;
  margin-top: 8px;
  font-size: 13px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.base-node__body {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.base-node__chip {
  max-width: 100%;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 12px;
  line-height: 18px;
}

.base-node__branches {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.base-node__branch-row {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 22px;
  padding-right: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  :deep(.add-node-btn) {
    right: calc(-8px - var(--node-padding));
  }

  :deep(.vue-flow__handle-right:not([data-connect-layer])) {
    right: calc(-1 * var(--node-padding));
  }
}
</style>
