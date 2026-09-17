<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { ClockIcon, Redo2Icon, Undo2Icon } from '@lucide/vue'
import { ElButton, ElCard, ElDivider, ElSpace, ElTooltip } from 'element-plus'
import HistoryPanel from './HistoryPanel.vue'
import { chordLabel } from '@mg/worker-flow-editor/composables/hotkeys/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import type { PopoverBox } from '@mg/worker-flow-core/domain/chrome'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { MAX_HISTORY, useHistoryStore } from '@mg/worker-flow-editor/stores/history/index'

defineOptions({ name: 'HistoryToolbar' })

const canvas = useCanvasStore()
  const history = useHistoryStore()
const actions = useGraphActions()
const undoLabel = computed(() =>
  history.canUndo ? `撤销（${history.historyCount} / ${MAX_HISTORY}）` : '撤销',
)
const undoTip = computed(() => `${undoLabel.value} ${chordLabel('undo')}`)
const redoTip = computed(() => `重做 ${chordLabel('redo')}`)
const dockRef = useTemplateRef<HTMLElement>('dockRef')
const anchor = ref<PopoverBox | null>(null)

function toggleHistory() {
  const rect = dockRef.value?.getBoundingClientRect()
  if (rect) {
    anchor.value = { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
  }
  canvas.toggleHistory()
}
</script>

<template>
  <div ref="dockRef" class="history-toolbar" data-history-trigger>
    <ElCard class="history-toolbar__dock" shadow="never" role="toolbar" aria-label="历史">
      <ElSpace alignment="center" :size="6">
        <ElTooltip :content="undoTip" placement="top" :show-after="180">
          <ElButton
            class="history-toolbar__dock-btn"
            native-type="button"
            text
            size="small"
            :disabled="!history.canUndo"
            :aria-label="undoLabel"
            @click="actions.undo"
          >
            <Undo2Icon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
        <ElTooltip :content="redoTip" placement="top" :show-after="180">
          <ElButton
            class="history-toolbar__dock-btn"
            native-type="button"
            text
            size="small"
            :disabled="!history.canRedo"
            aria-label="重做"
            @click="actions.redo"
          >
            <Redo2Icon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
        <ElDivider
          class="history-toolbar__dock-divider"
          direction="vertical"
          :style="{ height: 'var(--wf-dock-icon)' }"
        />
        <ElTooltip content="变更历史" placement="top" :show-after="180">
          <ElButton
            class="history-toolbar__dock-btn"
            :class="{ 'history-toolbar__dock-btn--active': canvas.historyOpen }"
            native-type="button"
            text
            size="small"
            aria-label="变更历史"
            :aria-pressed="canvas.historyOpen"
            @click="toggleHistory"
          >
            <ClockIcon aria-hidden="true" />
          </ElButton>
        </ElTooltip>
      </ElSpace>
    </ElCard>
    <HistoryPanel
      v-if="canvas.historyOpen && anchor"
      :anchor="anchor"
      ignore="[data-history-trigger]"
    />
  </div>
</template>

<style lang="scss" scoped>
.history-toolbar {
  position: absolute;
  left: 16px;
  bottom: 16px;
  z-index: 21;
  width: max-content;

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
      background: var(--el-color-primary-light-9);
    }
  }

  &__dock-divider {
    margin: 0;
    flex-shrink: 0;
  }
}
</style>
