<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import { Variable, Pencil, Trash2, GripVertical } from '@lucide/vue'
import InputVarTypeIcon from '../../icons/InputVarTypeIcon.vue'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'
import { BetterCard } from '@mg/components'

const props = defineProps<{
  item: InputVar
  /** 预览。编辑态（缺省）开放拖拽、编辑、删除与悬停换操作。 */
  readonly?: boolean
  /**
   * 卡片悬停阴影。缺省时编辑态开启、预览态关闭。
   * 预览态可传 true 手动打开；编辑态悬停与操作始终开启。
   */
  hoverable?: boolean
  showLegacyBadge?: boolean
}>()

defineEmits<{
  edit: []
  remove: []
}>()

defineOptions({ name: 'PanelInputVarItem' })

const preview = computed(() => !!props.readonly)
const hoverEnabled = computed(() => !preview.value || !!props.hoverable)
</script>

<template>
  <BetterCard
    data-variable-item
    size="small"
    bordered
    :shadow="hoverEnabled ? 'hover' : 'never'"
    :embedded="!props.hoverable && preview"
    :content-style="{ padding: '0 10px' }"
  >
    <div class="panel-input-var-item" :class="{ 'is-readonly': preview }">
      <ElButton
        v-if="!preview"
        role="button"
        tag="div"
        text
        link
        size="small"
        class="panel-input-var-item__drag"
        aria-label="拖拽排序"
      >
        <GripVertical :size="14" />
      </ElButton>
      <div class="panel-input-var-item__name">
        <Variable :size="14" class="panel-input-var-item__icon" />
        <span class="panel-input-var-item__variable" :title="item.variable">{{
          item.variable
        }}</span>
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
          <span class="panel-input-var-item__meta">
            <span v-if="item.required" class="panel-input-var-item__required">必填</span>
            <InputVarTypeIcon :type="item.type" class="panel-input-var-item__type" />
          </span>
          <span v-if="!preview" class="panel-input-var-item__actions">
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
              class="panel-input-var-item__action"
              size="small"
              type="danger"
              aria-label="删除"
              @click="$emit('remove')"
            >
              <Trash2 :size="14" />
            </ElButton>
          </span>
        </slot>
      </div>
    </div>
  </BetterCard>
</template>

<style scoped>
.panel-input-var-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
}

.panel-input-var-item.is-readonly {
  cursor: default;
}

.panel-input-var-item__drag {
  display: none;
  align-items: center;
  padding-right: 2px;
}

.panel-input-var-item:not(.is-readonly):hover .panel-input-var-item__drag {
  display: flex;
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
  color: var(--el-text-color-regular);
}

.panel-input-var-item__type {
  color: var(--el-text-color-regular);
}

.panel-input-var-item__actions {
  display: none;
  align-items: center;
  gap: 2px;
}

.panel-input-var-item:not(.is-readonly):hover .panel-input-var-item__meta {
  display: none;
}
.panel-input-var-item:not(.is-readonly):hover .panel-input-var-item__icon {
  display: none;
}

.panel-input-var-item:not(.is-readonly):hover .panel-input-var-item__actions {
  display: flex;
}

.panel-input-var-item__action {
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
}

.panel-input-var-item__action + .panel-input-var-item__action {
  margin-left: 0;
}
</style>
