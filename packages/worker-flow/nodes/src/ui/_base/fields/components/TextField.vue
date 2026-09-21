<script setup lang="ts">
import { ElFormItem, ElInput } from 'element-plus'

defineProps<{ label?: string; placeholder?: string }>()
const emit = defineEmits<{ change: [value: string] }>()
const modelValue = defineModel<unknown>()
function onInput(value: string) {
  modelValue.value = value
  emit('change', value)
}
</script>
<template>
  <ElFormItem :label="label">
    <ElInput
      :model-value="modelValue == null ? '' : String(modelValue)"
      :placeholder="placeholder"
      @update:model-value="onInput"
    />
  </ElFormItem>
</template>
