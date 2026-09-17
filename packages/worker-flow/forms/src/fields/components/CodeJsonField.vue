<script setup lang="ts">
import { ElFormItem, ElInput } from 'element-plus'

defineProps<{
  label?: string
  placeholder?: string
  rows?: number
  mode?: 'code' | 'json'
}>()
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
      type="textarea"
      class="code-json-field"
      :class="{ 'code-json-field--code': mode === 'code' || mode === 'json' }"
      :model-value="modelValue == null ? '' : String(modelValue)"
      :placeholder="placeholder ?? (mode === 'json' ? '{ }' : undefined)"
      :rows="rows ?? 10"
      @update:model-value="onInput"
    />
  </ElFormItem>
</template>

<style scoped>
.code-json-field--code :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}
</style>
