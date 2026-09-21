<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElInput, ElMessage } from 'element-plus'
import { Trash2 } from '@lucide/vue'
import PanelTypeSelector from '../panel/PanelTypeSelector.vue'
import type { PanelTypeOption } from '../panel/types'
import type { CodeOutputSchema } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  readonly?: boolean
  typeOptions?: PanelTypeOption[]
}>()

const DEFAULT_TYPE_OPTIONS: PanelTypeOption[] = [
  { value: 'string', label: 'String' },
  { value: 'number', label: 'Number' },
  { value: 'object', label: 'Object' },
  { value: 'array[string]', label: 'Array[String]' },
  { value: 'array[number]', label: 'Array[Number]' },
  { value: 'array[object]', label: 'Array[Object]' },
]

const modelValue = defineModel<CodeOutputSchema>({ default: () => ({}) })

defineOptions({ name: 'PanelOutputVarList' })

const entries = computed(() => Object.entries(modelValue.value))
const options = computed(() => props.typeOptions ?? DEFAULT_TYPE_OPTIONS)

function onNameInput(index: number, raw: string | number) {
  const next = String(raw).replace(/\s/g, '_')
  const list = entries.value
  const oldKey = list[index]?.[0]
  if (!oldKey || next === oldKey) return
  // ponytail: 上游用 outputKeyOrders 数组保序，本地契约无此字段——重名会塌缩字典，这里直接拒写
  if (list.some(([key], i) => i !== index && key === next)) {
    ElMessage.error(`变量名重复：${next}`)
    return
  }
  // 同位替换重建字典，保住插入序
  modelValue.value = Object.fromEntries(
    list.map(([key, value], i) => (i === index ? [next, value] : [key, value])),
  )
}

function onTypeChange(index: number, type: string) {
  const entry = entries.value[index]
  if (!entry) return
  const [key, value] = entry
  modelValue.value = { ...modelValue.value, [key]: { ...value, type } }
}

function onRemove(index: number) {
  modelValue.value = Object.fromEntries(entries.value.filter((_, i) => i !== index))
}
</script>

<template>
  <div class="panel-output-var-list">
    <div v-for="([key, schema], index) in entries" :key="key" class="panel-output-var-list__row">
      <ElInput
        class="panel-output-var-list__name"
        :model-value="key"
        placeholder="变量名"
        :disabled="readonly"
        @update:model-value="onNameInput(index, $event)"
      />
      <PanelTypeSelector
        :model-value="schema.type"
        :options="options"
        :readonly="readonly"
        @update:model-value="onTypeChange(index, $event)"
      />
      <ElButton
        v-if="!readonly"
        native-type="button"
        text
        size="small"
        class="panel-output-var-list__remove"
        aria-label="删除"
        @click="onRemove(index)"
      >
        <Trash2 :size="14" />
      </ElButton>
    </div>
  </div>
</template>

<style scoped>
.panel-output-var-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-output-var-list__row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.panel-output-var-list__name {
  flex: 1;
  min-width: 0;
}

.panel-output-var-list__remove {
  --el-button-text-color: var(--el-text-color-secondary);
  --el-button-hover-text-color: var(--el-color-danger);
  --el-button-hover-bg-color: var(--el-color-danger-light-9);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
}
</style>
