<script setup lang="ts">
import { ElFormItem, ElInput } from 'element-plus'

defineProps<{ label?: string }>()
const emit = defineEmits<{ change: [value: number | undefined] }>()
const modelValue = defineModel<number | undefined>()
function onInput(raw: string) {
  const value = raw === '' ? undefined : Number(raw)
  modelValue.value = value
  emit('change', value)
}
</script>
<template>
  <ElFormItem :label="label">
    <ElInput
      type="number"
      :model-value="modelValue == null ? '' : String(modelValue)"
      @update:model-value="onInput"
    />
  </ElFormItem>
</template>
