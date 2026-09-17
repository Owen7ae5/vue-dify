<script setup lang="ts">
import { ref } from 'vue'
import {
  EllipsisIcon,
  HandIcon,
  LayoutGridIcon,
  MousePointerIcon,
  PlusIcon,
  StickyNoteIcon,
} from '@lucide/vue'
import { ElButton, ElCard, ElDivider, ElSpace, ElTooltip } from 'element-plus'
import ExportImageMenu from './ExportImageMenu.vue'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { useRegisterImageExport } from '@mg/worker-flow-editor/composables/useRegisterImageExport'
import { SelectorPlacement, selectorAnchorFromRect } from '@mg/worker-flow-core/domain/chrome'
import type { PopoverBox } from '@mg/worker-flow-core/domain/chrome'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { BlockEnum, ControlMode } from '@mg/worker-flow-core/types/workflow'

defineOptions({ name: 'OperatorToolbar' })

useRegisterImageExport()

const canvas = useCanvasStore()
  const ui = useUiStore()
const actions = useGraphActions()
const moreAnchor = ref<PopoverBox | null>(null)

function organizeLayout() {
  // ponytail: vertical layout menu parked; click applies horizontal until direction picker returns
  actions.organizeNodes('horizontal')
}

function toggleMore(event: MouseEvent) {
  if (!ui.capabilities.operatorMore) return
  if (canvas.operatorMoreOpen) {
    canvas.closeOperatorMore()
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  moreAnchor.value = { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
  canvas.toggleOperatorMore()
}

function setMode(mode: ControlMode) {
  actions.closeSelector()
  ui.setControlMode(mode)
}

function addNode(event: MouseEvent) {
  if (canvas.selector.open && canvas.selector.mode === 'on-pane') {
    actions.closeSelector()
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  actions.openPaneSelector({
    x: event.clientX,
    y: event.clientY,
    flowX: 0,
    flowY: 0,
    anchor: selectorAnchorFromRect(rect, { placement: SelectorPlacement.right, offset: 8 }),
  })
}

function addNote(event: MouseEvent) {
  actions.closeSelector()
  actions.startCandidate(BlockEnum.Note, { x: event.clientX, y: event.clientY })
}
</script>

<template>
  <div class="operator-toolbar">
    <ElCard class="operator-toolbar__dock" shadow="never" role="toolbar" aria-label="画布工具">
      <ElSpace :size="6" alignment="center" direction="vertical">
        <ElTooltip
          v-if="ui.capabilities.operatorAddNode"
          content="添加节点"
          placement="right"
          :show-after="180"
        >
          <ElButton
            class="operator-toolbar__dock-btn"
            :class="{
              'operator-toolbar__dock-btn--active':
                canvas.selector.open && canvas.selector.mode === 'on-pane',
            }"
            native-type="button"
            text
            size="small"
            aria-label="添加节点"
            :aria-pressed="canvas.selector.open && canvas.selector.mode === 'on-pane'"
            @click="addNode"
          >
            <PlusIcon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
        <ElTooltip
          v-if="ui.capabilities.operatorAddNote"
          content="添加注释"
          placement="right"
          :show-after="180"
        >
          <ElButton
            class="operator-toolbar__dock-btn"
            :class="{
              'operator-toolbar__dock-btn--active': canvas.candidate?.type === BlockEnum.Note,
            }"
            native-type="button"
            text
            size="small"
            aria-label="添加注释"
            :aria-pressed="canvas.candidate?.type === BlockEnum.Note"
            @click="addNote"
          >
            <StickyNoteIcon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
        <ElDivider
          v-if="ui.capabilities.operatorAddNode || ui.capabilities.operatorAddNote"
          class="operator-toolbar__dock-divider"
          direction="horizontal"
          :style="{ width: 'var(--wf-dock-icon)' }"
        />
        <ElTooltip
          v-if="ui.capabilities.pointerMode"
          content="指针"
          placement="right"
          :show-after="180"
        >
          <ElButton
            class="operator-toolbar__dock-btn"
            :class="{
              'operator-toolbar__dock-btn--active': ui.controlMode === ControlMode.Pointer,
            }"
            native-type="button"
            text
            size="small"
            aria-label="指针"
            :aria-pressed="ui.controlMode === ControlMode.Pointer"
            @click="setMode(ControlMode.Pointer)"
          >
            <MousePointerIcon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
        <ElTooltip
          :content="ui.capabilities.pointerMode ? '抓手 Space' : '抓手（预览锁定）'"
          placement="right"
          :show-after="180"
        >
          <ElButton
            class="operator-toolbar__dock-btn"
            :class="{
              'operator-toolbar__dock-btn--active': ui.controlMode === ControlMode.Hand,
            }"
            native-type="button"
            text
            size="small"
            aria-label="抓手"
            :aria-pressed="ui.controlMode === ControlMode.Hand"
            :disabled="!ui.capabilities.pointerMode"
            @click="setMode(ControlMode.Hand)"
          >
            <HandIcon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
        <ElDivider
          class="operator-toolbar__dock-divider"
          direction="horizontal"
          :style="{ width: 'var(--wf-dock-icon)' }"
        />
        <ElTooltip
          v-if="ui.capabilities.organizeLayout"
          content="整理布局"
          placement="right"
          :show-after="180"
        >
          <ElButton
            class="operator-toolbar__dock-btn"
            native-type="button"
            text
            size="small"
            aria-label="整理布局"
            @click="organizeLayout"
          >
            <LayoutGridIcon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
        <span v-if="ui.capabilities.operatorMore" data-operator-more-trigger>
          <ElTooltip content="更多" placement="right" :show-after="180">
            <ElButton
              class="operator-toolbar__dock-btn"
              :class="{ 'operator-toolbar__dock-btn--active': canvas.operatorMoreOpen }"
              native-type="button"
              text
              size="small"
              aria-label="更多"
              :aria-pressed="canvas.operatorMoreOpen"
              @click="toggleMore"
            >
              <EllipsisIcon aria-hidden="true" />
            </ElButton>
          </ElTooltip>
        </span>
      </ElSpace>
    </ElCard>
    <ExportImageMenu
      v-if="ui.capabilities.operatorMore && canvas.operatorMoreOpen && moreAnchor"
      :anchor="moreAnchor"
      @close="canvas.closeOperatorMore()"
    />
  </div>
</template>

<style lang="scss" scoped>
.operator-toolbar {
  position: absolute;
  top: 50%;
  left: 16px;
  z-index: 21;
  transform: translateY(-50%);

  &__dock {
    width: max-content;
    flex-shrink: 0;
    border-radius: var(--el-border-radius-base);
    border: 1px solid var(--el-border-color);
    background: var(--el-bg-color);
    box-shadow: var(--el-box-shadow-light);

    :deep(.el-card__body) {
      padding: var(--wf-dock-pad);
    }
  }

  &__dock-btn {
    width: var(--wf-dock-btn);
    height: var(--wf-dock-btn);
    color: var(--el-text-color-secondary);

    :deep(svg) {
      width: var(--wf-dock-icon);
      height: var(--wf-dock-icon);
    }

    &--active {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-8);
    }
  }

  &__dock-divider {
    margin: 0;
    flex-shrink: 0;
  }
}

[data-operator-more-trigger] {
  display: contents;
}
</style>
