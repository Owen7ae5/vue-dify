<script setup lang="ts">
import { computed, ref } from 'vue'
import { BaseEdge, EdgeLabelRenderer, getBezierPath, Position, useVueFlow } from '@vue-flow/core'
import { AddNodeButton } from '@mg/worker-flow-editor/components/workflow/chrome/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { EDGE_Z_INDEX } from '@mg/worker-flow-core/constants/workflow'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import type { CommonEdgeType } from '@mg/worker-flow-core/types/workflow'
import type { SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'

const props = defineProps<{
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  selected?: boolean
  data?: CommonEdgeType
  sourceNode?: { parentNode?: string; zIndex?: number }
}>()

defineOptions({ inheritAttrs: false })

const canvas = useCanvasStore()
const ui = useUiStore()
const actions = useGraphActions()
const { nodesSelectionActive } = useVueFlow()
const labelHover = ref(false)
const active = computed(() =>
  canvas.isEdgeActive({
    id: props.id,
    source: props.source,
    target: props.target,
    selected: props.selected,
    hovering: props.data?._hovering,
  }),
)
const showAdd = computed(
  () => ui.capabilities.createNodes && canvas.shouldShowEdgeAdd(props.id, labelHover.value),
)

const path = computed(() =>
  getBezierPath({
    sourceX: props.sourceX - 8,
    sourceY: props.sourceY,
    sourcePosition: Position.Right,
    targetX: props.targetX + 8,
    targetY: props.targetY,
    targetPosition: Position.Left,
    curvature: 0.16,
  }),
)

const stroke = computed(() => (active.value ? 'var(--el-color-primary)' : 'var(--el-border-color)'))
const zIndex = computed(() =>
  props.sourceNode?.parentNode ? (props.sourceNode.zIndex ?? EDGE_Z_INDEX) : EDGE_Z_INDEX,
)

function onInsert(_event: MouseEvent, anchor: SelectorAnchor) {
  actions.openEdgeSelector({
    edgeId: props.id,
    sourceId: props.source,
    sourceHandle: props.sourceHandle ?? 'source',
    targetId: props.target,
    targetHandle: props.targetHandle ?? 'target',
    anchor,
  })
}

function onContextMenu(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  if (!ui.capabilities.contextMenus) return
  nodesSelectionActive.value = false
  actions.selectEdge(props.id)
  actions.openEdgeMenu(props.id, { x: event.clientX, y: event.clientY })
}
</script>

<template>
  <BaseEdge
    :id="id"
    :path="path[0]"
    :style="{ stroke: stroke, strokeWidth: active ? 3 : 2.5 }"
    :interaction-width="24"
  />
  <EdgeLabelRenderer>
    <div
      class="edge-label nodrag nopan"
      data-edge-add
      :class="{ 'edge-label--live': showAdd }"
      :style="{ transform: `translate(-50%, -50%) translate(${path[1]}px, ${path[2]}px)`, zIndex }"
      @mouseenter="labelHover = true"
      @mouseleave="labelHover = false"
      @contextmenu="onContextMenu"
    >
      <AddNodeButton v-show="showAdd" @click="onInsert" @contextmenu="onContextMenu" />
    </div>
  </EdgeLabelRenderer>
</template>

<style lang="scss" scoped>
.edge-label {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  pointer-events: all;
}

.edge-label :deep(.add-node-btn) {
  display: none;
  position: relative;
  top: auto;
  right: auto;
  transform: none;
}

.edge-label--live :deep(.add-node-btn) {
  display: flex;
}

.edge-label :deep(.add-node-btn:hover) {
  transform: scale(1.25);
}
</style>
