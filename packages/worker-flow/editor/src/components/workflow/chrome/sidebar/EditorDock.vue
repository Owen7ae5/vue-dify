<script setup lang="ts">
import { ElSplitter, ElSplitterPanel } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useTimeoutFn } from '@vueuse/core'
import NodeInspector from './NodeInspector.vue'
import VariablesPanel from './VariablesPanel.vue'
import {
  isDockCollapsed,
  nodeWidthFromSplitterSizes,
  paneMinPx,
  panePx,
} from '@mg/worker-flow-core/domain/chrome'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'

/** 窗口拖完再卸 Splitter，避免拖的过程中每像素重挂节点栏。 */
const SPLITTER_RESET_MS = 80

const ui = useUiStore()
const root = useTemplateRef<HTMLElement>('root')
const splitterEpoch = ref(0)
let observer: ResizeObserver | null = null
let dragging = false
let dockWasCollapsed = false

const chromeSlotOpen = computed(() => ui.variablesOpen)
const dockOpen = computed(() => ui.nodePanelOpen || chromeSlotOpen.value)
const panes = computed(() => ui.dockPanes)

function resetSplitter() {
  if (dragging) return
  splitterEpoch.value += 1
}

const splitterReset = useTimeoutFn(resetSplitter, SPLITTER_RESET_MS, { immediate: false })

function scheduleSplitterReset() {
  if (dragging) return
  splitterReset.start()
}

function measure() {
  const width = root.value?.clientWidth ?? 0
  const height = root.value?.clientHeight ?? 0
  const collapsed = isDockCollapsed(width, height)
  if (width > 0) ui.setEditorViewportWidth(width)
  if (collapsed) {
    dockWasCollapsed = true
    return
  }
  if (dockWasCollapsed && !dragging) {
    dockWasCollapsed = false
    resetSplitter()
  }
}

function onResize(_index: number, sizes: number[]) {
  dragging = true
  const width = nodeWidthFromSplitterSizes(sizes, ui.nodePanelOpen)
  if (width == null) return
  ui.setLiveNodePanelWidth(width)
}

function onResizeEnd(_index: number, sizes: number[]) {
  const width = nodeWidthFromSplitterSizes(sizes, ui.nodePanelOpen)
  if (width != null) {
    ui.setNodePanelWidth(width, ui.editorViewportWidth, chromeSlotOpen.value)
  }
  ui.setLiveNodePanelWidth(null)
  dragging = false
}

watch(() => ui.editorViewportWidth, scheduleSplitterReset)

onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  if (root.value) observer.observe(root.value)
})

onBeforeUnmount(() => {
  splitterReset.stop()
  observer?.disconnect()
  ui.setLiveNodePanelWidth(null)
})
</script>

<template>
  <div
    ref="root"
    class="editor-dock"
    data-editor-dock
    data-export-ignore
    :data-splitter-epoch="splitterEpoch"
  >
    <ElSplitter
      v-if="dockOpen"
      :key="splitterEpoch"
      class="editor-dock__split"
      data-editor-splitter
      @resize="onResize"
      @resize-end="onResizeEnd"
    >
      <ElSplitterPanel
        class="editor-dock__spacer"
        :size="panePx(panes.spacer)"
        :min="paneMinPx(panes.canvas)"
      />
      <ElSplitterPanel
        v-if="ui.nodePanelOpen"
        class="editor-dock__pane"
        :min="paneMinPx(panes.min)"
        :max="panePx(panes.max)"
        :size="panePx(panes.node)"
      >
        <NodeInspector />
      </ElSplitterPanel>
      <ElSplitterPanel
        v-if="chromeSlotOpen"
        class="editor-dock__pane"
        :size="panePx(panes.chrome)"
        :resizable="false"
      >
        <div class="editor-dock__chrome-slot" data-chrome-slot>
          <VariablesPanel />
        </div>
      </ElSplitterPanel>
    </ElSplitter>
  </div>
</template>

<style lang="scss" scoped>
.editor-dock,
.editor-dock__split,
.editor-dock__chrome-slot {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.editor-dock {
  position: absolute;
  inset: 0;
  z-index: 22;
  overflow: hidden;
  pointer-events: none;
}

.editor-dock__split,
:deep(.el-splitter) {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  pointer-events: none;
  background: transparent;
}

.editor-dock__chrome-slot {
  border-left: 1px solid var(--el-border-color);
  background: var(--el-bg-color);
}

:deep(.el-splitter-bar) {
  pointer-events: auto;
  background: var(--el-border-color);
}

:deep(.el-splitter-panel.editor-dock__pane) {
  pointer-events: auto;
  flex-grow: 0;
  flex-shrink: 0;
}

:deep(.el-splitter-panel) {
  min-width: 0;
  overflow: hidden;
}

:deep(.el-splitter-panel.editor-dock__spacer) {
  flex-grow: 1;
  pointer-events: none;
  background: transparent;
  overflow: visible;
}
</style>
