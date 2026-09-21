<script setup lang="ts">
import { Background } from '@vue-flow/background'
import { SelectionMode, VueFlow } from '@vue-flow/core'
import { MiniMap } from '@vue-flow/minimap'
import { computed, toRefs, watch } from 'vue'
import {
  AlignGuides,
  BlockSelector,
  CandidateNode,
  EdgeContextMenu,
  EditorDock,
  HistoryToolbar,
  NodeContextMenu,
  OperatorToolbar,
  PaneContextMenu,
  SelectionContextMenu,
  ZoomToolbar,
} from '@mg/worker-flow-editor/components/workflow/chrome/index'
import WorkflowEdge from './WorkflowEdge.vue'
import { useCanvas } from '../composables'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { CUSTOM_EDGE, NODE_DRAG_THRESHOLD } from '@mg/worker-flow-core/constants/workflow'
import { EXPORT_FIT_MIN_ZOOM } from '@mg/worker-flow-core/domain/canvas'
import { shellFor } from '@mg/worker-flow-nodes/ui/shells/index'
import { ensureEditorStores } from '@mg/worker-flow-editor/stores/provide-editor-stores'
import { useThemeStore } from '@mg/worker-flow-editor/stores/theme/index'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { provideWorkflowOptionHost } from '@mg/worker-flow-nodes'
import { BlockEnum, EditorMode } from '@mg/worker-flow-core/types/workflow'
import type { EditorMode as EditorModeType } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowEditorProps } from '@mg/worker-flow-editor/host/editor-surface'

const props = withDefaults(defineProps<WorkflowEditorProps>(), {
  mode: EditorMode.Edit,
})

ensureEditorStores()
provideWorkflowOptionHost(props.host ?? {})

const workflow = useWorkflowStore()
const canvas = useCanvasStore()
const ui = useUiStore()
const actions = useGraphActions()
const themeStore = useThemeStore()
const { nodes, edges } = toRefs(workflow)
const caps = computed(() => ui.capabilities)

const {
  isHand,
  contextMenuOpen,
  isValidConnection,
  helperLines,
  applySnap,
  onlyRenderVisibleElements,
} = useCanvas()

const canBoxSelect = computed(() => caps.value.multiSelect && !isHand.value && !canvas.candidate)
const nodesDraggable = computed(
  () => caps.value.nodesDraggable && !isHand.value && !canvas.candidate,
)
const panOnDrag = computed(() => {
  if (!caps.value.panZoom) return false
  if (canvas.candidate) return false
  return isHand.value ? true : ([1] as number[])
})

watch(
  () => props.mode as EditorModeType,
  (mode) => {
    ui.setEditorMode(mode)
    if (mode === EditorMode.Preview) {
      canvas.closeMenus()
      canvas.closeSelector()
      canvas.clearCandidate()
      canvas.closeOperatorMore()
      canvas.closeHistory()
      const selected = ui.selectedNode
      if (selected?.data.type === BlockEnum.Note) actions.selectNode(null)
    }
  },
  { immediate: true },
)

/** 关掉 Vue Flow 点边时的默认反选节点；边选中只走 `selectEdge`。 */
const defaultEdgeOptions = { type: CUSTOM_EDGE, selectable: false }
</script>

<template>
  <div
    class="workflow-canvas wf-theme"
    :class="{
      dark: themeStore.isDark,
      'workflow-canvas--hand': isHand,
      'workflow-canvas--box-selecting': canvas.boxSelecting,
      'workflow-canvas--placing': Boolean(canvas.candidate),
      'workflow-canvas--preview': ui.editorMode === EditorMode.Preview,
    }"
    tabindex="0"
    :style="{ '--dock-offset': `${ui.dockOffset}px` }"
  >
    <div class="workflow-canvas__canvas">
      <VueFlow
        v-model:nodes="nodes"
        v-model:edges="edges"
        :default-edge-options="defaultEdgeOptions"
        :min-zoom="canvas.capturingCanvas ? EXPORT_FIT_MIN_ZOOM : 0.25"
        :max-zoom="2"
        :pan-on-drag="panOnDrag"
        :selection-on-drag="canBoxSelect"
        :selection-key-code="canBoxSelect ? true : false"
        :multiselection-key-code="caps.multiSelect ? true : null"
        :selection-mode="SelectionMode.Partial"
        :select-nodes-on-drag="false"
        :node-drag-threshold="NODE_DRAG_THRESHOLD"
        :elevate-nodes-on-select="false"
        :elevate-edges-on-select="false"
        :nodes-draggable="nodesDraggable"
        :nodes-connectable="caps.nodesConnectable"
        :elements-selectable="caps.singleSelect"
        :pan-on-scroll="caps.panZoom && !contextMenuOpen"
        :zoom-on-scroll="caps.panZoom && !contextMenuOpen"
        :is-valid-connection="isValidConnection"
        :delete-key-code="null"
        :only-render-visible-elements="onlyRenderVisibleElements"
        @nodes-change="applySnap"
      >
        <template #node-custom="nodeProps">
          <component :is="shellFor(nodeProps.data.type)" v-bind="nodeProps" />
        </template>
        <template #edge-custom="edgeProps">
          <WorkflowEdge v-bind="edgeProps" />
        </template>
        <Background id="wf-dots" variant="dots" :gap="15" :size="2" :color="themeStore.dotColor" />
        <AlignGuides :lines="helperLines" />
      </VueFlow>
      <OperatorToolbar />
      <HistoryToolbar v-if="caps.historyToolbar" />
      <div class="workflow-canvas__map-zoom">
        <MiniMap
          v-if="canvas.showMiniMap"
          pannable
          zoomable
          :width="128"
          :height="88"
          :node-color="themeStore.minimapNodeColor"
          :mask-color="themeStore.minimapMaskColor"
        />
        <ZoomToolbar />
      </div>
      <BlockSelector v-if="caps.createNodes" :offset="8" />
      <CandidateNode v-if="caps.createNodes && canvas.candidate" />
      <template v-if="caps.contextMenus">
        <NodeContextMenu
          v-if="canvas.nodeMenu"
          :x="canvas.nodeMenu.x"
          :y="canvas.nodeMenu.y"
          :node-id="canvas.nodeMenu.nodeId"
          :anchor="canvas.nodeMenu.anchor"
          :placement="canvas.nodeMenu.placement"
          :offset="canvas.nodeMenu.offset"
          @close="canvas.closeMenus()"
        />
        <EdgeContextMenu
          v-if="canvas.edgeMenu"
          :x="canvas.edgeMenu.x"
          :y="canvas.edgeMenu.y"
          :edge-id="canvas.edgeMenu.edgeId"
          @close="canvas.closeMenus()"
        />
        <SelectionContextMenu
          v-if="canvas.selectionMenu"
          :x="canvas.selectionMenu.x"
          :y="canvas.selectionMenu.y"
          @close="canvas.closeMenus()"
        />
        <PaneContextMenu
          v-if="canvas.paneMenu"
          :x="canvas.paneMenu.x"
          :y="canvas.paneMenu.y"
          :flow-x="canvas.paneMenu.flowX"
          :flow-y="canvas.paneMenu.flowY"
          @close="canvas.closeMenus()"
        />
      </template>
      <div v-if="ui.notice" class="workflow-canvas__notice">{{ ui.notice }}</div>
    </div>
    <EditorDock />
  </div>
</template>

<style lang="scss" scoped>
.workflow-canvas {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  outline: none;

  &--placing {
    cursor: copy;

    :deep(.vue-flow__pane),
    :deep(.vue-flow__container) {
      cursor: copy;
    }
  }
}

.workflow-canvas__canvas {
  position: absolute;
  inset: 0;
}

:deep(.vue-flow) {
  width: 100%;
  height: 100%;
}

.workflow-canvas__map-zoom {
  position: absolute;
  right: calc(var(--dock-offset, 0px) + 16px);
  bottom: 16px;
  z-index: 21;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  width: var(--wf-minimap-width);

  :deep(.vue-flow__minimap) {
    position: relative !important;
    inset: auto !important;
    margin: 0 !important;
    width: 100% !important;
    height: var(--wf-minimap-height) !important;
  }
}

.workflow-canvas__notice {
  position: absolute;
  top: 16px;
  left: 50%;
  z-index: 24;
  padding: 8px 12px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color);
  box-shadow: var(--el-box-shadow);
  transform: translateX(-50%);
  font-size: 12px;
}
</style>
