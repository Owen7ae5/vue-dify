<script setup lang="ts">
import PanelInputVarItem from './PanelInputVarItem.vue'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

defineProps<{
  readonly?: boolean
}>()

const emit = defineEmits<{
  edit: [index: number]
}>()

const modelValue = defineModel<InputVar[]>({ default: () => [] })

defineOptions({ name: 'PanelInputVarList' })

function onRemove(index: number) {
  modelValue.value = modelValue.value.filter((_, i) => i !== index)
}
</script>

<template>
  <div class="panel-input-var-list">
    <div v-if="!modelValue.length" class="panel-input-var-list__empty">暂无变量</div>
    <PanelInputVarItem
      v-for="(item, index) in modelValue"
      :key="`${index}-${item.variable}`"
      :item="item"
      :readonly="readonly"
      @edit="emit('edit', index)"
      @remove="onRemove(index)"
    />
  </div>
</template>

<style scoped>
.panel-input-var-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.panel-input-var-list__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 42px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
