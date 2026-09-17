<script setup lang="ts">
import { Pencil, Trash2, Variable } from '@lucide/vue'
import { ElButton } from 'element-plus'

defineProps<{
  name: string
  typeLabel: string
  summary?: string
  locked?: boolean
}>()

defineEmits<{
  edit: []
  remove: []
}>()
</script>

<template>
  <div class="variable-list-card" :class="{ 'variable-list-card--locked': locked }">
    <div class="variable-list-card__row">
      <Variable class="variable-list-card__icon" :size="16" aria-hidden="true" />
      <span class="variable-list-card__name">{{ name }}</span>
      <span class="variable-list-card__type">{{ typeLabel }}</span>
      <div v-if="!locked" class="variable-list-card__actions">
        <ElButton
          native-type="button"
          text
          circle
          size="small"
          class="variable-list-card__btn"
          aria-label="编辑"
          @click="$emit('edit')"
        >
          <Pencil :size="14" />
        </ElButton>
        <ElButton
          native-type="button"
          text
          circle
          size="small"
          class="variable-list-card__btn variable-list-card__btn--danger"
          aria-label="删除"
          @click="$emit('remove')"
        >
          <Trash2 :size="14" />
        </ElButton>
      </div>
    </div>
    <p v-if="summary" class="variable-list-card__summary">{{ summary }}</p>
  </div>
</template>

<style lang="scss" scoped>
.variable-list-card {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-fill-color);

  &__row {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__icon {
    flex-shrink: 0;
    color: var(--el-color-primary);
  }

  &__name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-primary);
  }

  &__type {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__actions {
    display: flex;
    margin-left: auto;
    gap: 2px;
  }

  &__btn {
    width: 24px;
    height: 24px;
    margin: 0;
    color: var(--el-text-color-secondary);

    &--danger:hover {
      color: var(--el-color-danger);
    }
  }

  &__summary {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
