<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import { PlusIcon } from '@lucide/vue'
import VarItem from './VarItem.vue'
import { BlockEnum, InputVarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'

withDefaults(
  defineProps<{
    count?: number
  }>(),
  { count: undefined },
)

const { data, list, host } = usePanelCommit(BlockEnum.Start, BlockEnum.StartPlaceholder)
const disabled = computed(() => host.disabled?.value ?? false)

const variables = list('variables', () => ({
  variable: `input_${(data.value?.variables?.length ?? 0) + 1}`,
  label: '输入',
  type: InputVarType.paragraph,
  required: true,
}))

function update(index: number, value: InputVar) {
  variables.update(index, value)
}
</script>

<template>
  <div class="var-list">
    <div class="var-list__header">
      <h3 class="var-list__title">输入字段{{ count !== undefined ? ` (${count})` : '' }}</h3>
      <ElButton
        native-type="button"
        text
        :disabled="disabled"
        class="var-list__add"
        @click="variables.add()"
      >
        <PlusIcon :size="14" :stroke-width="2" aria-hidden="true" />
        添加字段
      </ElButton>
    </div>
    <div v-if="!variables.items.length" class="var-list__empty">暂无输入字段</div>
    <VarItem
      v-for="(item, index) in variables.items"
      :key="index"
      :item="item"
      :disabled="disabled"
      class="var-list__item"
      @update="update(index, $event)"
      @remove="variables.remove(index)"
    />
  </div>
</template>

<style lang="scss" scoped>
.var-list {
  display: flex;
  flex-direction: column;
  gap: 8px;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &__title {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
  }

  &__add {
    height: auto;
    padding: 0;
    margin: 0;
    border: 0;
    background: transparent;
    color: var(--el-color-primary);
    font-size: 12px;
    font-weight: 400;

    &:deep(.el-button__icon) {
      margin-right: 4px;
    }
  }

  &__empty {
    padding: 20px;
    border: 1px dashed var(--el-border-color);
    border-radius: 10px;
    text-align: center;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__item + &__item {
    margin-top: 0;
  }
}
</style>
