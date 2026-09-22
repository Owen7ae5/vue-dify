<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useVueFlow } from '@vue-flow/core'
import { CheckIcon, ScanIcon, ZoomInIcon, ZoomOutIcon } from '@lucide/vue'
import { ElButton, ElCard, ElTooltip } from 'element-plus'
import { ContextMenu } from '../menu'
import { BetterCard } from '@mg/components'
import { chordLabel, type ChordId } from '@mg/worker-flow-editor/composables/hotkeys/index'
import type { PopoverBox } from '@mg/worker-flow-core/domain/chrome'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'

defineOptions({ name: 'ZoomToolbar' })

const MIN_ZOOM = 0.25
const MAX_ZOOM = 2
const PRESETS: ReadonlyArray<{ label: string; value: number; chord?: ChordId }> = [
  { label: '200%', value: 2 },
  { label: '100%', value: 1, chord: 'zoom100' },
  { label: '75%', value: 0.75 },
  { label: '50%', value: 0.5, chord: 'zoom50' },
  { label: '25%', value: 0.25 },
]

const canvas = useCanvasStore()
const { zoomIn, zoomOut, zoomTo, fitView, viewport } = useVueFlow()
const menuOpen = ref(false)
const menuAnchor = shallowRef<PopoverBox | null>(null)
const percent = computed(() => Math.round((viewport.value.zoom || 1) * 100))
const canZoomOut = computed(() => (viewport.value.zoom || 1) > MIN_ZOOM + 0.001)
const canZoomIn = computed(() => (viewport.value.zoom || 1) < MAX_ZOOM - 0.001)

function closeMenu() {
  menuOpen.value = false
}

function toggleMenu(event: MouseEvent) {
  if (menuOpen.value) {
    closeMenu()
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  menuAnchor.value = { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
  menuOpen.value = true
}

function setZoom(value: number) {
  void zoomTo(value)
  closeMenu()
}

function fit() {
  void fitView({ padding: 0.2 })
  closeMenu()
}

function toggleMiniMap() {
  canvas.toggleMiniMap()
  closeMenu()
}
</script>

<template>
  <div class="zoom-toolbar">
    <ElCard class="zoom-toolbar__dock" shadow="never" role="toolbar" aria-label="缩放">
      <ElTooltip content="缩小" placement="top" :show-after="180">
        <ElButton
          class="zoom-toolbar__dock-btn"
          native-type="button"
          text
          size="small"
          :disabled="!canZoomOut"
          aria-label="缩小"
          @click="() => zoomOut()"
        >
          <ZoomOutIcon aria-hidden="true" />
        </ElButton>
      </ElTooltip>
      <div class="zoom-toolbar__percent-tip">
        <ElTooltip content="选择缩放比例" placement="top" :show-after="180">
          <ElButton
            native-type="button"
            text
            size="small"
            class="zoom-toolbar__percent"
            data-zoom-trigger
            :aria-expanded="menuOpen"
            aria-haspopup="menu"
            :aria-label="`当前缩放 ${percent}%`"
            @click="toggleMenu"
          >
            {{ percent }}%
          </ElButton>
        </ElTooltip>
      </div>
      <ElTooltip content="放大" placement="top" :show-after="180">
        <ElButton
          class="zoom-toolbar__dock-btn"
          native-type="button"
          text
          size="small"
          :disabled="!canZoomIn"
          aria-label="放大"
          @click="() => zoomIn()"
        >
          <ZoomInIcon aria-hidden="true" />
        </ElButton>
      </ElTooltip>
    </ElCard>
    <ContextMenu
      v-if="menuOpen && menuAnchor"
      :x="menuAnchor.x"
      :y="menuAnchor.y"
      :anchor="menuAnchor"
      placement="top"
      :offset="8"
      ignore="[data-zoom-trigger]"
      @close="closeMenu"
    >
      <BetterCard
        data-popover
        data-context-menu
        size="small"
        bordered
        shadow="always"
        :segmented="{ content: true }"
        :content-style="{ padding: '8px' }"
      >
        <div class="zoom-toolbar__menu">
          <ElButton
            v-for="preset in PRESETS"
            :key="preset.value"
            native-type="button"
            text
            class="zoom-toolbar__item"
            @click="setZoom(preset.value)"
          >
            {{ preset.label }}
            <span v-if="preset.chord" class="zoom-toolbar__kbd">{{
              chordLabel(preset.chord)
            }}</span>
          </ElButton>
          <ElButton native-type="button" text class="zoom-toolbar__item" @click="fit">
            <span class="zoom-toolbar__left">
              <ScanIcon class="zoom-toolbar__ico" :stroke-width="1.75" aria-hidden="true" />
              自适应视图
            </span>
            <span class="zoom-toolbar__kbd">{{ chordLabel('fitView') }}</span>
          </ElButton>
          <div class="zoom-toolbar__sep" />
          <ElButton native-type="button" text class="zoom-toolbar__item" @click="toggleMiniMap">
            <span class="zoom-toolbar__left">
              <CheckIcon
                v-if="canvas.showMiniMap"
                class="zoom-toolbar__ico zoom-toolbar__ico--check"
                :stroke-width="2.25"
                aria-hidden="true"
              />
              <span v-else class="zoom-toolbar__ico" aria-hidden="true" />
              小地图
            </span>
          </ElButton>
        </div>
      </BetterCard>
    </ContextMenu>
  </div>
</template>

<style lang="scss" scoped>
@use '../style/menu-fields.scss' as menu;

.zoom-toolbar {
  width: 100%;

  &__dock {
    box-sizing: border-box;
    width: 100%;
    overflow: hidden;
    flex-shrink: 0;
    border-radius: var(--el-border-radius-base);
    border: 1px solid var(--el-border-color);
    background: var(--el-bg-color);
    box-shadow: var(--el-box-shadow-light);

    :deep(.el-card__body) {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: var(--wf-dock-gap);
      padding: var(--wf-dock-pad);
    }
  }

  &__dock-btn {
    flex: 0 0 auto;
    width: var(--wf-dock-btn);
    height: var(--wf-dock-btn);
    min-width: 0;
    margin: 0;
    padding: 0;

    :deep(svg) {
      width: var(--wf-dock-icon);
      height: var(--wf-dock-icon);
    }
  }

  &__percent-tip {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;

    :deep(.el-button) {
      flex: 1;
      width: 100%;
    }
  }

  &__percent {
    width: 100%;
    height: var(--wf-dock-btn);
    min-width: 0;
    min-height: 0;
    margin: 0;
    padding: 0 2px;
    font-size: 12px;
    line-height: 16px;
    font-variant-numeric: tabular-nums;
  }

  &__menu {
    @include menu.shell;
  }

  &__item {
    @include menu.item;
  }

  &__left {
    @include menu.left;
  }

  &__ico {
    @include menu.ico;

    &--check {
      color: var(--el-color-primary);
    }
  }

  &__kbd {
    @include menu.kbd;
  }

  &__sep {
    @include menu.sep;
  }
}
</style>
