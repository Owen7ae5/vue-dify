<script setup lang="ts">
import { ref } from 'vue'
import { useEventListener } from '@vueuse/core'
import { EllipsisIcon } from '@lucide/vue'
import { ElButton, ElCard, ElTooltip } from 'element-plus'
import {
  NOTE_SEP_MARGIN_X,
  NOTE_SEP_SIZE,
  NOTE_SWATCH_MARGIN_X,
  NOTE_SWATCH_SIZE,
  NOTE_THEME_HEX,
  NOTE_THEMES,
  NOTE_TOOL_SIZE,
  NOTE_TOOLBAR_GAP,
  NOTE_TOOLBAR_PAD_X,
} from '@mg/worker-flow-core/constants/workflow'
import { useNodeChrome } from '@mg/worker-flow-nodes/ui/surface/index'

const props = defineProps<{
  nodeId: string
  color: string
  /** 未编辑选中：靠右，与普通节点「更多」同位置；编辑态居中。 */
  compact?: boolean
}>()

const emit = defineEmits<{
  color: [value: string]
  edit: []
}>()

const { closeMenus, actions } = useNodeChrome(() => props.nodeId)
const colorsOpen = ref(false)

function closeColors() {
  colorsOpen.value = false
}

function pickColor(value: string) {
  emit('color', value)
  closeColors()
}

function openColors() {
  const already = colorsOpen.value
  closeColors()
  if (already) return
  closeMenus()
  colorsOpen.value = true
}

function onMore(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  closeColors()
  const el = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (!el) return
  const rect = el.getBoundingClientRect()
  actions.toggleNodeMenu(props.nodeId, {
    x: rect.left,
    y: rect.top,
    anchor: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    placement: 'bottom-end',
  })
}

useEventListener(
  window,
  'pointerdown',
  (event: PointerEvent) => {
    if (!colorsOpen.value) return
    if (event.target instanceof Element && event.target.closest('.note-toolbar')) return
    closeColors()
  },
  { capture: true },
)
</script>

<template>
  <ElCard
    class="note-toolbar nodrag nopan"
    :class="{ 'note-toolbar--compact': compact }"
    shadow="never"
    data-export-ignore
    @mousedown.prevent.stop
    @click.stop
  >
    <span class="note-toolbar__anchor" :class="{ 'note-toolbar__anchor--end': compact }">
      <ElButton
        native-type="button"
        text
        class="note-toolbar__swatch"
        data-popover-trigger
        aria-label="颜色"
        title="颜色"
        :aria-expanded="colorsOpen"
        :style="{ background: color }"
        @click="openColors"
      />
      <div v-if="colorsOpen" class="note-toolbar__palette note-toolbar__flyout" data-popover>
        <ElButton
          v-for="theme in NOTE_THEMES"
          :key="theme"
          native-type="button"
          text
          class="note-toolbar__dot"
          :class="{ 'note-toolbar__dot--on': NOTE_THEME_HEX[theme] === color }"
          :style="{ background: NOTE_THEME_HEX[theme] }"
          @click="pickColor(NOTE_THEME_HEX[theme])"
        />
      </div>
    </span>
    <slot />
    <span class="note-toolbar__sep" />
    <ElTooltip content="更多" placement="top" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="note-toolbar__tool"
        data-node-more
        aria-label="更多"
        @click="onMore"
      >
        <EllipsisIcon :size="14" :stroke-width="1.75" aria-hidden="true" />
      </ElButton>
    </ElTooltip>
  </ElCard>
</template>

<style lang="scss" scoped>
.note-toolbar {
  position: absolute;
  left: 50%;
  bottom: calc(100% + var(--wf-node-more-gap));
  z-index: 8;
  box-sizing: border-box;
  width: max-content;
  overflow: visible;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-bg-color);
  box-shadow: var(--el-box-shadow);
  transform: translateX(-50%);

  &--compact {
    right: var(--wf-node-more-gap);
    left: auto;
    transform: none;
  }

  :deep(.el-card__body) {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    gap: v-bind('`${NOTE_TOOLBAR_GAP}px`');
    overflow: visible;
    padding: 4px v-bind('`${NOTE_TOOLBAR_PAD_X}px`');
  }

  &__swatch,
  &__tool {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: v-bind('`${NOTE_TOOL_SIZE}px`');
    height: v-bind('`${NOTE_TOOL_SIZE}px`');
    min-width: v-bind('`${NOTE_TOOL_SIZE}px`');
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--el-text-color-secondary);
    cursor: pointer;

    &:hover {
      background: var(--el-fill-color-darker);
      color: var(--el-text-color-primary);
    }

    svg {
      width: 14px;
      height: 14px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  }

  &__tool--on {
    background: color-mix(in srgb, var(--el-color-primary) 18%, var(--el-bg-color));
    color: var(--el-color-primary);
  }

  &__swatch {
    width: v-bind('`${NOTE_SWATCH_SIZE}px`');
    height: v-bind('`${NOTE_SWATCH_SIZE}px`');
    min-width: v-bind('`${NOTE_SWATCH_SIZE}px`');
    margin: 0 v-bind('`${NOTE_SWATCH_MARGIN_X}px`');
    border: 2px solid var(--el-bg-color);
    border-radius: 999px;
    box-shadow: 0 0 0 1px var(--el-border-color);
  }

  &__anchor {
    position: relative;
    display: inline-flex;
  }

  &__flyout {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    z-index: 2;
  }

  &__anchor--end &__flyout {
    right: 0;
    left: auto;
  }

  &__palette {
    display: flex;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--el-border-color);
    border-radius: 10px;
    background: var(--el-bg-color);
    box-shadow: var(--el-box-shadow);
  }

  &__dot {
    width: 16px;
    height: 16px;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 2px solid transparent;
    border-radius: 50%;
    cursor: pointer;

    &--on {
      border-color: var(--el-text-color-primary);
    }
  }

  &__sep {
    flex-shrink: 0;
    width: v-bind('`${NOTE_SEP_SIZE}px`');
    height: 14px;
    margin: 0 v-bind('`${NOTE_SEP_MARGIN_X}px`');
    background: var(--el-border-color);
  }
}
</style>
