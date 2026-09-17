<script setup lang="ts">
import { ElFormItem, ElOption, ElSelect } from 'element-plus'

defineProps<{
  label?: string
  options?: Array<{ label: string; value: string }>
}>()
const emit = defineEmits<{ change: [value: string] }>()
const modelValue = defineModel<unknown>()
function onChange(value: string) {
  modelValue.value = value
  emit('change', value)
}
</script>
<template>
  <ElFormItem :label="label">
    <ElSelect
      :model-value="modelValue == null ? '' : String(modelValue)"
      @update:model-value="onChange"
    >
      <ElOption
        v-for="option in options ?? []"
        :key="option.value"
        :label="option.label"
        :value="option.value"
      />
    </ElSelect>
  </ElFormItem>
</template>
