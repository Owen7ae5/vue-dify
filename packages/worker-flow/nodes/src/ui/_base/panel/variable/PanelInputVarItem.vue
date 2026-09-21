<script setup lang="ts">
import { ElButton } from 'element-plus'
import { Variable, Pencil, Trash2 } from '@lucide/vue'
import InputVarTypeIcon from '../../components/InputVarTypeIcon.vue'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

defineProps<{
  item: InputVar
  readonly?: boolean
  showLegacyBadge?: boolean
}>()

defineEmits<{
  edit: []
  remove: []
}>()

defineOptions({ name: 'PanelInputVarItem' })
</script>

<template>
  <div class="panel-input-var-item">
    <div class="panel-input-var-item__name">
      <Variable :size="14" class="panel-input-var-item__icon" />
      <span class="panel-input-var-item__variable" :title="item.variable">{{ item.variable }}</span>
      <template v-if="item.label">
        <span class="panel-input-var-item__dot">·</span>
        <span class="panel-input-var-item__label" :title="String(item.label)">{{
          item.label
        }}</span>
      </template>
      <span v-if="showLegacyBadge" class="panel-input-var-item__legacy">LEGACY</span>
    </div>
    <div class="panel-input-var-item__right">
      <slot name="right">
        <template v-if="readonly">
          <span v-if="item.required" class="panel-input-var-item__required">Required</span>
          <InputVarTypeIcon :type="item.type" class="panel-input-var-item__type" />
        </template>
        <template v-else>
          <span class="panel-input-var-item__meta">
            <span v-if="item.required" class="panel-input-var-item__required">Required</span>
            <InputVarTypeIcon :type="item.type" class="panel-input-var-item__type" />
          </span>
          <span class="panel-input-var-item__actions">
            <ElButton
              native-type="button"
              text
              size="small"
              class="panel-input-var-item__action"
              aria-label="编辑"
              @click="$emit('edit')"
            >
              <Pencil :size="14" />
            </ElButton>
            <ElButton
              native-type="button"
              text
              size="small"
              class="panel-input-var-item__action panel-input-var-item__action--danger"
              aria-label="删除"
              @click="$emit('remove')"
            >
              <Trash2 :size="14" />
            </ElButton>
          </span>
        </template>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.panel-input-var-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
  cursor: pointer;
}

.panel-input-var-item:hover {
  box-shadow: var(--el-box-shadow-lighter);
}

.panel-input-var-item__name {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.panel-input-var-item__icon {
  flex: none;
  color: var(--el-color-primary);
}

.panel-input-var-item__variable {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
}

.panel-input-var-item__dot {
  flex: none;
  font-size: 12px;
  font-weight: 500;
  color: var(--el-text-color-placeholder);
}

.panel-input-var-item__label {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-secondary);
}

.panel-input-var-item__legacy {
  flex: none;
  padding: 0 4px;
  border: 1px solid var(--el-color-primary-light-5);
  border-radius: 4px;
  font-size: 10px;
  line-height: 14px;
  color: var(--el-color-primary-light-3);
}

.panel-input-var-item__right {
  display: flex;
  align-items: center;
  margin-left: 8px;
  flex: none;
}

.panel-input-var-item__meta {
  display: flex;
  align-items: center;
}

.panel-input-var-item__required {
  margin-right: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.panel-input-var-item__type {
  color: var(--el-text-color-secondary);
}

.panel-input-var-item__actions {
  display: none;
  align-items: center;
  gap: 2px;
}

.panel-input-var-item:hover .panel-input-var-item__meta {
  display: none;
}

.panel-input-var-item:hover .panel-input-var-item__actions {
  display: flex;
}

.panel-input-var-item__action {
  --el-button-text-color: var(--el-text-color-secondary);
  --el-button-hover-text-color: var(--el-text-color-regular);
  --el-button-hover-bg-color: var(--el-fill-color);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
}

.panel-input-var-item__action + .panel-input-var-item__action {
  margin-left: 0;
}

.panel-input-var-item__action--danger {
  --el-button-hover-text-color: var(--el-color-danger);
  --el-button-hover-bg-color: var(--el-color-danger-light-9);
}
</style>
