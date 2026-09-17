<script setup lang="ts">
import { ElButton, ElCard } from 'element-plus'
import { BlockIcon } from '@mg/worker-flow-nodes/ui/index'
import { useWorkflowValidation, type IssueGroup } from '@mg/worker-flow-editor'

defineProps<{
  group: IssueGroup
}>()

const emit = defineEmits<{
  close: []
}>()

const { locate } = useWorkflowValidation()

function fixGroup(group: IssueGroup) {
  if (group.nodeId) locate(group.nodeId)
  emit('close')
}
</script>

<template>
  <ElCard class="checklist-group" :shadow="'never'">
    <div class="checklist-group__self">
      <div class="checklist-group__head">
        <BlockIcon v-if="group.type" :type="group.type" size="sm" />
        <span class="checklist-group__title">{{ group.title }}</span>
        <ElButton
          v-if="group.nodeId"
          native-type="button"
          text
          type="primary"
          size="small"
          class="checklist-group__fix"
          @click="fixGroup(group)"
        >
          前往修复
        </ElButton>
      </div>
      <div v-if="group.issues.length" class="checklist-group__body">
        <div
          v-for="(issue, index) in group.issues"
          :key="`${issue.code}-${issue.nodeId ?? 'graph'}-${issue.field ?? index}`"
          class="checklist-group__issue-row"
        >
          <span class="checklist-group__rail" aria-hidden="true" />
          <p class="checklist-group__issue" :class="`checklist-group__issue--${issue.level}`">
            {{ issue.message }}
          </p>
        </div>
      </div>
    </div>
  </ElCard>
</template>

<style lang="scss" scoped>
.checklist-group {
  --el-card-border-radius: 10px;
  --el-card-border-color: var(--el-border-color);
  --el-card-bg-color: transparent;
  flex-shrink: 0;
  overflow: visible;
  border-radius: 10px;
  background: transparent;

  :deep(.el-card__body) {
    flex-grow: 0;
    overflow: visible;
    padding: 10px 12px;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
  }

  &__title {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__fix {
    flex-shrink: 0;
    margin: 0 0 0 auto;
    padding: 0 4px;
    border: 0;
    background: transparent;
    font-size: 12px;
    font-weight: 400;
    line-height: 18px;
    opacity: 0;
    pointer-events: none;
  }

  &__self:hover &__fix,
  &__self:focus-within &__fix {
    opacity: 1;
    pointer-events: auto;
  }

  &__body {
    display: flex;
    flex-direction: column;
    margin-top: 4px;
  }

  &__issue-row {
    display: flex;
    align-items: stretch;
  }

  &__rail {
    position: relative;
    flex: 0 0 20px;
    align-self: stretch;
    width: 20px;

    &::before {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: 9.5px;
      width: 1px;
      background: var(--el-border-color);
    }

    &::after {
      content: '';
      position: absolute;
      top: 12px;
      left: 10px;
      width: 6.5px;
      height: 6.5px;
      border-radius: 50%;
      background: var(--el-color-warning);
      box-shadow: 0 0 0 1.5px var(--el-bg-color);
      transform: translate(-50%, -50%);
    }
  }

  &__issue {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 0 4px 0 2px;
    font-weight: 400;
    font-size: 12px;
    line-height: 24px;
    white-space: normal;

    &--error,
    &--warning {
      color: var(--el-color-warning);
    }
  }
}
</style>
