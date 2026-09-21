<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { Handle, Position } from '@vue-flow/core'
import Ellipsis from '@mg/worker-flow-nodes/ui/Ellipsis/index.vue'
import AddNodeButton from '@mg/worker-flow-nodes/ui/AddNodeButton.vue'
import NodeMoreButton from '@mg/worker-flow-nodes/ui/NodeMoreButton.vue'
import BlockIcon from '@mg/worker-flow-nodes/ui/BlockIcon/index.vue'
import {
  useGraphActions,
  useNodeChrome,
  useNodeValidation,
} from '@mg/worker-flow-nodes/ui/surface/index'
import { getSourceHandles } from '@mg/worker-flow-core/domain/node-rules'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { getNodeBody, provideNodeView } from '@mg/worker-flow-nodes/ui/bodies/index'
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

const validation = useNodeValidation()
const def = computed(() => nodeRegistry.get(props.data.type))
const hideTarget = computed(() => Boolean(def.value?.rules?.noIncoming))
const hideSource = computed(() => Boolean(def.value?.rules?.noOutgoing))
const sourceHandles = computed(() => getSourceHandles(props.data))
const isBranch = computed(() => sourceHandles.value.length > 1)
const preview = computed(() => nodeRegistry.previewOf(props.data))
const body = computed(() => getNodeBody(props.data.type))

// 画布 body 的宿主上下文（与面板侧 PanelHost 对称）：body 及其子组件经 useNodeView 消费
const graphActions = useGraphActions()
provideNodeView({
  nodeId: props.id,
  type: props.data.type,
  data: computed(() => props.data),
  selected: computed(() => Boolean(props.selected)),
  upstreamVars: (expected) => graphActions.getUpstreamVars(props.id, expected),
})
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
})

// useResizeObserver 内部已做 isSupported 检测（无 ResizeObserver 的环境自动跳过）并随 scope 自动断开
useResizeObserver(root, () => syncMeasuredHeight())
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
          <Ellipsis :line-clamp="1" :tooltip="false">{{ data.title }}</Ellipsis>
          <span
            v-if="badge"
            class="base-node__issue"
            :class="`base-node__issue--${badge.level}`"
            :title="badge.title"
          />
        </div>
      </div>
    </div>

    <component :is="body" v-if="body" />
    <template v-else>
      <div v-if="preview.kind === 'chips'" class="base-node__body">
        <div v-if="!preview.items.length" class="base-node__empty">{{ preview.empty }}</div>
        <div
          v-for="(item, index) in preview.items"
          :key="`${index}-${item}`"
          class="base-node__chip"
        >
          {{ item }}
        </div>
      </div>
      <div v-else-if="preview.kind === 'text' && preview.text" class="base-node__body">
        <Ellipsis :line-clamp="3" :tooltip="false">{{ preview.text }}</Ellipsis>
      </div>
    </template>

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
  width: var(--wf-node-width);
  min-height: var(--wf-node-height);
  padding: var(--node-padding);
  @include chrome.node-base-container;
  @include chrome.node-selected-state;

  .base-node__header {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .base-node__title {
    @include chrome.node-title-common;
  }

  .base-node__desc {
    @include chrome.node-desc-common;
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
}
</style>
