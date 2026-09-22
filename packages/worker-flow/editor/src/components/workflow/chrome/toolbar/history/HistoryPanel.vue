<script setup lang="ts">
import { computed, ref } from 'vue'
import { ClockIcon } from '@lucide/vue'
import { ElButton, ElPopover } from 'element-plus'
import { BetterCard } from '@mg/components'
import { Ellipsis } from '@mg/worker-flow-nodes/ui/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import {
  HistoryEvent,
  historyEventLabel,
  historyStepLabel,
} from '@mg/worker-flow-core/domain/history'
import type { PopoverBox } from '@mg/worker-flow-core/domain/chrome'
import type { HistoryListItem } from '@mg/worker-flow-core/domain/history'
import {
  layerPopperClass,
  popoverVisible,
  useLayerConfig,
  virtualTrigger,
} from '@mg/worker-flow-nodes/ui/surface/index'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { MAX_HISTORY, useHistoryStore } from '@mg/worker-flow-editor/stores/history/index'
import { useThemeStore } from '@mg/worker-flow-editor/stores/theme/index'
const props = defineProps<{
  anchor: PopoverBox
  ignore?: string | ((target: unknown) => boolean)
}>()

const history = useHistoryStore()
const canvas = useCanvasStore()
const theme = useThemeStore()
const { teleported } = useLayerConfig()
const actions = useGraphActions()
const visible = ref(true)

function close() {
  visible.value = false
  canvas.closeHistory()
}

function pick(item: HistoryListItem) {
  if (item.delta) actions.jumpHistory(item.delta)
  close()
}

function clear() {
  actions.clearHistory()
  close()
}

function onVisible(open: boolean) {
  visible.value = open
  if (!open) canvas.closeHistory()
}

function itemNodeTitle(item: HistoryListItem) {
  return item.event === HistoryEvent.LayoutOrganize ? undefined : item.meta?.nodeTitle
}

function itemLead(item: HistoryListItem) {
  return itemNodeTitle(item) ?? historyEventLabel(item.event)
}

function itemTrail(item: HistoryListItem) {
  const step = `(${historyStepLabel(item.delta)})`
  return itemNodeTitle(item) ? `${historyEventLabel(item.event)} ${step}` : step
}

const triggerRef = computed(() => virtualTrigger(props.anchor))
</script>

<template>
  <ElPopover
    v-bind="popoverVisible(visible, onVisible)"
    virtual-triggering
    :virtual-ref="triggerRef"
    placement="top-start"
    :show-arrow="false"
    :offset="8"
    :teleported="teleported"
    :persistent="false"
    :hide-after="0"
    :show-after="0"
    trigger="click"
    width="auto"
    :popper-class="layerPopperClass(theme.isDark)"
  >
    <BetterCard
      class="history-panel"
      data-popover
      size="small"
      bordered
      shadow="always"
      closable
      :segmented="{ footer: true }"
      :header-style="{ padding: '10px 12px 8px' }"
      :content-style="{ padding: '4px 6px 8px' }"
      :footer-style="{ padding: '8px 12px 12px' }"
      @close="close"
    >
      <template #header>
        <strong class="history-panel__title">变更历史</strong>
      </template>
      <div v-if="!history.historyEntries.length" class="history-panel__empty">
        <ClockIcon :size="24" :stroke-width="1.75" aria-hidden="true" />
        <p>尚未更改任何内容</p>
      </div>
      <div v-else class="history-panel__list">
        <ElButton
          v-for="item in history.historyEntries"
          :key="`${item.delta}-${item.event ?? 'start'}`"
          native-type="button"
          text
          class="history-panel__item"
          :class="{ 'history-panel__item--current': item.current }"
          :aria-current="item.current ? 'step' : undefined"
          @click="pick(item)"
        >
          <ClockIcon :size="14" :stroke-width="1.75" aria-hidden="true" />
          <span class="history-panel__text">
            <Ellipsis>{{ itemLead(item) }}</Ellipsis>
            <span class="history-panel__event">{{ itemTrail(item) }}</span>
          </span>
        </ElButton>
      </div>
      <template #footer>
        <div class="history-panel__footer">
          <ElButton
            v-if="history.historyEntries.length"
            native-type="button"
            text
            class="history-panel__clear"
            @click="clear"
          >
            清除历史记录
          </ElButton>
          <p class="history-panel__note">
            编辑会记在本机，离开编辑器后清空，最大记录 {{ MAX_HISTORY }} 条。
          </p>
        </div>
      </template>
    </BetterCard>
  </ElPopover>
</template>

<style lang="scss" scoped>
.history-panel {
  width: 257px;
  max-height: min(420px, calc(100vh - 32px));

  &__title {
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 28px 16px 32px;
    color: var(--el-text-color-secondary);

    svg {
      width: 24px;
      height: 24px;
    }

    p {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
    }
  }

  &__list {
    min-height: 0;
    max-height: min(280px, calc(100vh - 180px));
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    width: 100%;
    height: auto;
    min-height: 0;
    margin: 0;
    padding: 8px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--el-text-color-primary);
    font-weight: 400;
    text-align: left;
    font-size: 12px;
    line-height: 18px;

    :deep(> span) {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      width: 100%;
    }

    svg {
      flex: 0 0 auto;
      width: 14px;
      height: 14px;
      margin-top: 2px;
      color: var(--el-text-color-secondary);
    }

    span {
      min-width: 0;
    }

    .history-panel__text {
      flex: 1;
      display: flex;
      justify-content: space-between;
    }

    .history-panel__event {
      flex-shrink: 0;
      margin-inline-start: auto;
    }

    &:hover {
      background: var(--el-fill-color-darker);
    }

    &--current {
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);

      svg {
        color: var(--el-color-primary);
      }
    }
  }

  &__footer {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  &__clear {
    width: 100%;
    height: auto;
    min-height: 0;
    margin: 0;
    padding: 6px 8px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--el-color-danger);
    font-size: 12px;
    line-height: 18px;
    text-align: left;

    &:hover {
      background: var(--el-fill-color-darker);
    }
  }

  &__note {
    margin: 0;
    color: var(--el-text-color-secondary);
    font-size: 11px;
    line-height: 16px;
  }
}
</style>
