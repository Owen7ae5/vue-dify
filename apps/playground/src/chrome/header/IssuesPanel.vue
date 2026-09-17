<script setup lang="ts">
import { computed, ref } from 'vue'
import { ListChecksIcon, XIcon } from '@lucide/vue'
import { ElBadge, ElButton, ElPopover, ElTooltip } from 'element-plus'
import ChecklistGroup from './ChecklistGroup.vue'
import { useWorkflowTheme, useWorkflowValidation } from '@mg/worker-flow-editor'
import {
  layerPopperClass,
  popoverVisible,
  useLayerConfig,
} from '@mg/worker-flow-nodes/ui/surface/index'

const issuesOpen = ref(false)
const { teleported } = useLayerConfig()
const { isDark } = useWorkflowTheme()
const { groups, result } = useWorkflowValidation()

const groupCount = computed(() => groups.value.length)

const issueBadge = computed(() => {
  if (!groupCount.value) return null
  return {
    count: groupCount.value,
    level: result.value.errors ? ('error' as const) : ('warning' as const),
  }
})

function close() {
  issuesOpen.value = false
}

function onVisible(open: boolean) {
  issuesOpen.value = open
}
</script>

<template>
  <ElPopover
    v-bind="popoverVisible(issuesOpen, onVisible)"
    placement="bottom-end"
    :show-arrow="false"
    :offset="8"
    :teleported="teleported"
    :persistent="false"
    :hide-after="0"
    :show-after="0"
    trigger="click"
    width="auto"
    :popper-class="layerPopperClass(isDark)"
  >
    <div v-if="issuesOpen" class="issues-panel" data-popover>
      <header class="issues-panel__header">
        <div class="issues-panel__titles">
          <strong class="issues-panel__title">检查清单({{ groupCount }})</strong>
          <p v-if="groupCount" class="issues-panel__lead">发布前请解决以下问题</p>
        </div>
        <ElButton
          native-type="button"
          text
          circle
          size="small"
          class="issues-panel__close"
          aria-label="关闭"
          @click="close"
        >
          <XIcon :size="14" :stroke-width="2" aria-hidden="true" />
        </ElButton>
      </header>
      <div class="issues-panel__body">
        <p v-if="!groups.length" class="issues-panel__empty">没有发现问题</p>
        <ChecklistGroup v-for="group in groups" :key="group.key" :group="group" @close="close" />
      </div>
    </div>
    <template #reference>
      <span data-issues-trigger>
        <ElTooltip content="检查" placement="bottom" :show-after="180">
          <ElBadge
            :value="issueBadge?.count ?? 0"
            :hidden="!issueBadge"
            :type="issueBadge?.level === 'error' ? 'danger' : 'warning'"
          >
            <ElButton
              native-type="button"
              size="small"
              class="issues-panel__trigger"
              :type="issuesOpen ? 'primary' : 'default'"
              aria-label="检查"
              :aria-pressed="issuesOpen"
            >
              <ListChecksIcon :size="16" :stroke-width="1.75" aria-hidden="true" />
            </ElButton>
          </ElBadge>
        </ElTooltip>
      </span>
    </template>
  </ElPopover>
</template>

<style lang="scss" scoped>
[data-issues-trigger] {
  display: inline-flex;
  align-items: center;
}

.issues-panel {
  display: flex;
  flex-direction: column;
  width: var(--wf-panel-width);
  max-height: min(680px, calc(100vh - 32px));
  overflow: hidden;
  padding: 12px 0;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color);
  border-radius: 12px;
  box-shadow: var(--el-box-shadow);

  &__trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;

    :deep(svg) {
      width: 16px;
      height: 16px;
    }
  }

  &__header {
    display: flex;
    flex-shrink: 0;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    padding: 0 12px 8px;
  }

  &__titles {
    min-width: 0;
  }

  &__title {
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
  }

  &__lead {
    margin: 2px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 18px;
  }

  &__close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--el-text-color-secondary);

    &:hover {
      background: var(--el-fill-color-darker);
      color: var(--el-text-color-primary);
    }
  }

  &__body {
    min-height: 0;
    padding: 0 12px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__empty {
    margin: 8px 0 12px;
    font-size: 12px;
    line-height: 18px;
    color: var(--el-text-color-secondary);
  }
}
</style>
