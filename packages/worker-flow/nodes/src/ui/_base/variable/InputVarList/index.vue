<script setup lang="ts">
import draggable from 'vuedraggable'
import PanelInputVarItem from './InputVarItem.vue'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

defineProps<{
  readonly?: boolean
  /** 传给每一行。预览态默认无悬停，可手动打开；编辑态由行强制开启。 */
  hoverable?: boolean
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
    <draggable
      v-else
      v-model="modelValue"
      tag="div"
      item-key="variable"
      handle=".panel-input-var-item__drag"
      :disabled="readonly"
      animation="100"
      class="panel-input-var-list__items"
    >
      <template #item="{ element, index }">
        <PanelInputVarItem
          :key="element.variable"
          :item="element"
          :readonly="readonly"
          :hoverable="hoverable"
          @edit="emit('edit', index)"
          @remove="onRemove(index)"
        />
      </template>
    </draggable>
  </div>
</template>

<style scoped>
.panel-input-var-list,
.panel-input-var-list__items {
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
