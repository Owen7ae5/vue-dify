<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useEventListener } from '@vueuse/core'
import { useVueFlow } from '@vue-flow/core'
import { BlockIcon } from '@mg/worker-flow-nodes/ui/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import {
  CONTAINER_BORDER,
  CONTAINER_FRAME,
  CONTAINER_HEADER_HEIGHT,
  NOTE_AUTHOR,
  NOTE_AUTHOR_GAP,
  NOTE_AUTHOR_LINE_HEIGHT,
  NOTE_PAD_BOTTOM,
  NOTE_PAD_TOP,
  NOTE_PAD_X,
  NOTE_STRIPE_HEIGHT,
  NoteColor,
  hexFromNoteTheme,
} from '@mg/worker-flow-core/constants/workflow'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { candidateOverlayStyle } from '@mg/worker-flow-core/domain/chrome'
import { insertedNodeSize } from '@mg/worker-flow-core/domain/canvas/layout'
import { getDefaultNodeData, getSourceHandles } from '@mg/worker-flow-core/domain/node-rules'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'

const canvas = useCanvasStore()
const actions = useGraphActions()
const { vueFlowRef, screenToFlowCoordinate, viewport } = useVueFlow()

const candidate = computed(() => canvas.candidate)
const mouse = shallowRef({ x: candidate.value?.x ?? 0, y: candidate.value?.y ?? 0 })
const type = computed(() => candidate.value?.type)
const data = computed(() => (type.value ? getDefaultNodeData(type.value) : null))
const kind = computed(() => (type.value ? nodeRegistry.kindOf(type.value) : 'base'))
const preview = computed(() =>
  data.value ? nodeRegistry.previewOf(data.value) : { kind: 'none' as const },
)
const sourceHandles = computed(() => (data.value ? getSourceHandles(data.value) : []))
const size = computed(() => (type.value ? insertedNodeSize(type.value) : { width: 0, height: 0 }))
const sized = computed(() => kind.value === 'container' || kind.value === 'note')
const overlayStyle = computed(() => ({
  ...candidateOverlayStyle(mouse.value, viewport.value.zoom || 1),
  width: `${size.value.width}px`,
  height: sized.value ? `${size.value.height}px` : undefined,
  minHeight: sized.value ? undefined : `${size.value.height}px`,
}))
const noteAccent = computed(() => {
  const node = data.value
  return node && isNodeType(node, BlockEnum.Note) ? hexFromNoteTheme(node.theme) : NoteColor.blue
})
const noteAuthor = computed(() => {
  const node = data.value
  if (!node || !isNodeType(node, BlockEnum.Note) || !node.showAuthor) return ''
  return node.author || NOTE_AUTHOR
})
const boxStyle = computed(() => {
  if (kind.value === 'container') return { ...overlayStyle.value, ...containerChrome }
  if (kind.value === 'note')
    return {
      ...overlayStyle.value,
      '--note-accent': noteAccent.value,
      padding: `${NOTE_PAD_TOP}px ${NOTE_PAD_X}px ${NOTE_PAD_BOTTOM}px`,
    }
  return overlayStyle.value
})
const containerChrome = {
  padding: `${CONTAINER_FRAME}px`,
  borderWidth: `${CONTAINER_BORDER}px`,
  '--container-header': `${CONTAINER_HEADER_HEIGHT}px`,
}

function isCanvasTarget(target: EventTarget | null) {
  const root = vueFlowRef.value
  if (!root || !(target instanceof Element) || !root.contains(target)) return false
  return !target.closest('.vue-flow__minimap, [role="toolbar"]')
}

useEventListener(
  window,
  'pointermove',
  (event: PointerEvent) => {
    mouse.value = { x: event.clientX, y: event.clientY }
  },
  { capture: true },
)

useEventListener(
  window,
  'click',
  (event: MouseEvent) => {
    const current = candidate.value
    if (!current || !isCanvasTarget(event.target)) return
    event.preventDefault()
    event.stopPropagation()
    const flow = screenToFlowCoordinate({ x: event.clientX, y: event.clientY })
    actions.addNodeAt(current.type, flow)
  },
  { capture: true },
)

useEventListener(
  window,
  'contextmenu',
  (event: MouseEvent) => {
    if (!candidate.value) return
    if (isCanvasTarget(event.target)) {
      event.preventDefault()
      event.stopPropagation()
    }
    actions.cancelCandidate()
  },
  { capture: true },
)
</script>

<template>
  <div
    v-if="type && data"
    class="candidate-node"
    :class="{
      'candidate-node--container': kind === 'container',
      'candidate-node--note': kind === 'note',
    }"
    :style="boxStyle"
  >
    <template v-if="kind === 'note'">
      <span class="candidate-node__stripe" />
      <div class="candidate-node__note-body">输入注释...</div>
      <div
        v-if="noteAuthor"
        class="candidate-node__note-author"
        :style="{
          paddingTop: `${NOTE_AUTHOR_GAP}px`,
          lineHeight: `${NOTE_AUTHOR_LINE_HEIGHT}px`,
        }"
      >
        {{ noteAuthor }}
      </div>
    </template>
    <template v-else>
      <div class="candidate-node__header">
        <BlockIcon :type="type" />
        <div class="candidate-node__title">{{ data.title }}</div>
      </div>
      <div v-if="kind === 'container'" class="candidate-node__container-body" />
      <div v-else-if="preview.kind === 'chips'" class="candidate-node__body">
        <div v-if="!preview.items.length" class="candidate-node__empty">
          {{ preview.empty }}
        </div>
        <div
          v-for="item in preview.items"
          :key="typeof item === 'string' ? item : item.text"
          class="candidate-node__chip"
        >
          {{ typeof item === 'string' ? item : item.text }}
        </div>
      </div>
      <div v-else-if="preview.kind === 'text' && preview.text" class="candidate-node__body">
        <div class="candidate-node__empty">{{ preview.text }}</div>
      </div>
      <div v-else-if="sourceHandles.length > 1" class="candidate-node__branches">
        <div v-for="handle in sourceHandles" :key="handle.id" class="candidate-node__branch-row">
          {{ handle.label }}
        </div>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.candidate-node {
  position: fixed;
  z-index: 23;
  box-sizing: border-box;
  pointer-events: none;
  opacity: 0.72;
  background: var(--el-bg-color);
  border: 1px solid var(--el-color-primary);
  border-radius: calc(var(--el-border-radius-base) * 1.6);
  box-shadow:
    0 0 0 1px var(--el-color-primary),
    var(--el-box-shadow-light);

  &:not(.candidate-node--container):not(.candidate-node--note) {
    width: var(--wf-node-width);
    padding: 12px;
  }

  &--note {
    display: flex;
    flex-direction: column;
    background: color-mix(
      in srgb,
      var(--note-accent) 18%,
      color-mix(in srgb, var(--el-bg-color) 80%, transparent)
    );
    border-top-color: var(--note-accent);
    border-radius: 12px;
    box-shadow:
      0 0 0 1px var(--note-accent),
      var(--el-box-shadow-light);
  }

  &__stripe {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    height: v-bind('`${NOTE_STRIPE_HEIGHT}px`');
    background: var(--note-accent);
    border-radius: 11px 11px 0 0;
  }

  &__note-body {
    flex: 1;
    font-size: 12px;
    line-height: 18px;
    color: var(--el-text-color-secondary);
  }

  &__note-author {
    margin-top: auto;
    padding-right: 16px;
    align-self: flex-start;
    color: var(--el-text-color-secondary);
    font-size: 11px;
  }

  &--container {
    display: flex;
    flex-direction: column;
    border-style: solid;
  }

  &__header {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 8px;
  }

  &--container &__header {
    height: var(--container-header);
    padding: 0 4px 8px;
    box-sizing: border-box;
  }

  &__title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
    color: var(--el-text-color-primary);
  }

  &__body {
    margin-top: 10px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__empty {
    width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    line-height: 20px;
    color: var(--el-text-color-secondary);
  }

  &__chip {
    max-width: 100%;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--el-fill-color-light);
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 18px;
  }

  &__branches {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__branch-row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-height: 22px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__container-body {
    flex: 1;
    min-height: 0;
    background-color: var(--el-bg-color-page);
    background-image: radial-gradient(
      circle,
      var(--wf-dot-color) calc(var(--wf-dot-size) / 2),
      transparent calc(var(--wf-dot-size) / 2)
    );
    background-size: var(--wf-dot-gap) var(--wf-dot-gap);
    border-radius: var(--el-border-radius-round);
  }
}
</style>
