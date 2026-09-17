<script setup lang="ts">
import type { FormSchema } from '@mg/worker-flow-core/domain/form-schema'
import FieldRenderer from './FieldRenderer.vue'
import FieldIssue from '../fields/components/FieldIssue.vue'

defineProps<{
  schema: FormSchema
}>()
const emit = defineEmits<{
  change: [value: Record<string, unknown>]
}>()
const modelValue = defineModel<Record<string, unknown>>({ required: true })
function onFieldChange(name: string, value: unknown) {
  const next = { ...modelValue.value, [name]: value }
  modelValue.value = next
  emit('change', next)
}
</script>

<template>
  <div class="form-renderer">
    <h3 v-if="schema.title" class="form-renderer__title">{{ schema.title }}</h3>
    <p v-if="schema.description" class="form-renderer__desc">{{ schema.description }}</p>
    <div v-for="field in schema.fields" :key="field.name" class="form-renderer__field">
      <FieldRenderer
        :field="field"
        :model-value="modelValue[field.name]"
        @update:model-value="onFieldChange(field.name, $event)"
      />
      <FieldIssue :field="field.name" />
    </div>
  </div>
</template>

<style scoped>
.form-renderer {
  display: contents;
}

.form-renderer__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.form-renderer__desc {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}

.form-renderer__field {
  display: contents;
}
</style>
