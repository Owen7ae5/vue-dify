<script setup lang="ts">
import { ElButton, ElInput, ElMessage } from 'element-plus'
import { Trash2 } from '@lucide/vue'
import VarSelect from '../../fields/components/VarSelect.vue'
import type { ValueSelector, Variable } from '@mg/worker-flow-core/types/workflow'

defineProps<{
  readonly?: boolean
}>()

const modelValue = defineModel<Variable[]>({ default: () => [] })

defineOptions({ name: 'PanelVarList' })

function patch(index: number, partial: Partial<Variable>) {
  modelValue.value = modelValue.value.map((item, i) =>
    i === index ? { ...item, ...partial } : item,
  )
}

function onNameInput(index: number, raw: string | number) {
  patch(index, { variable: String(raw).replace(/\s/g, '_') })
}

function onNameChange(index: number) {
  const name = modelValue.value.at(index)?.variable.trim()
  if (!name) return
  if (modelValue.value.some((item, i) => i !== index && item.variable === name)) {
    ElMessage.error(`变量名重复：${name}`)
  }
}

function onSelectorChange(index: number, selector: ValueSelector) {
  const patchPayload: Partial<Variable> = { value_selector: selector }
  const current = modelValue.value[index]
  if (current && !current.variable && selector.length) {
    const base = String(selector[selector.length - 1])
    const names = modelValue.value.map((item) => item.variable)
    let name = base
    let count = 1
    while (names.includes(name)) {
      name = `${base}_${count}`
      count += 1
    }
    patchPayload.variable = name
  }
  patch(index, patchPayload)
}

function onRemove(index: number) {
  modelValue.value = modelValue.value.filter((_, i) => i !== index)
}
</script>

<template>
  <div class="panel-var-list">
    <div v-for="(item, index) in modelValue" :key="index" class="panel-var-list__row">
      <ElInput
        class="panel-var-list__name"
        :model-value="item.variable"
        placeholder="变量名"
        :disabled="readonly"
        @update:model-value="onNameInput(index, $event)"
        @change="onNameChange(index)"
      />
      <VarSelect
        class="panel-var-list__ref"
        :model-value="item.value_selector"
        @update:model-value="onSelectorChange(index, $event)"
      />
      <ElButton
        v-if="!readonly"
        native-type="button"
        text
        size="small"
        class="panel-var-list__remove"
        aria-label="删除"
        @click="onRemove(index)"
      >
        <Trash2 :size="14" />
      </ElButton>
    </div>
  </div>
</template>

<style scoped>
.panel-var-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-var-list__row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.panel-var-list__name {
  width: 120px;
  flex: none;
}

.panel-var-list__ref {
  flex: 1;
  min-width: 0;
}

.panel-var-list__remove {
  --el-button-text-color: var(--el-text-color-secondary);
  --el-button-hover-text-color: var(--el-color-danger);
  --el-button-hover-bg-color: var(--el-color-danger-light-9);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
  opacity: 0;
}

.panel-var-list__row:hover .panel-var-list__remove,
.panel-var-list__remove:focus-visible {
  opacity: 1;
}
</style>
