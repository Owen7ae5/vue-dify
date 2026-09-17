<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ElFormItem } from 'element-plus'
import type { FormFieldSchema } from '@mg/worker-flow-core/domain/form-schema'
import { tryUsePanelHost } from '../host/panel-host'
import { getFieldComponent } from '../fields/registry'
import { createVariableResolver } from '@mg/worker-flow-core/domain/variable/index'
import '../fields/register-builtins'
import InputVarsField from '../fields/components/InputVarsField.vue'
import VariableInput from '../fields/components/VariableInput.vue'
import VarSelect from '../fields/components/VarSelect.vue'

const props = defineProps<{
  field: FormFieldSchema
}>()
const modelValue = defineModel<unknown>({ required: true })
const host = tryUsePanelHost()
const resolver = createVariableResolver(host?.rules)
const upstream = computed(() => {
  if (!host) return []
  const id = host.nodeId.value
  return id ? resolver.resolve(host.graph.value, id) : []
})

/**
 * 解析优先级：
 * 1. text + variables → VariableInput（text 单独仍走 TextField）
 * 2. variables 且非 text → VariableInput（textarea/code/json）
 * 3. 否则查字段注册表
 */
const resolved = computed<{ kind: 'variable-input' | 'component'; component?: Component }>(() => {
  const field = props.field
  if (field.type === 'text' && field.variables) {
    return { kind: 'variable-input' }
  }
  if (field.variables && field.type !== 'text') {
    return { kind: 'variable-input' }
  }
  return { kind: 'component', component: getFieldComponent(field.type) }
})
</script>

<template>
  <VariableInput
    v-if="resolved.kind === 'variable-input'"
    :label="field.label"
    :placeholder="field.placeholder"
    :variables="upstream"
    :model-value="typeof modelValue === 'string' ? modelValue : ''"
    @update:model-value="modelValue = $event"
  />
  <ElFormItem v-else-if="field.type === 'variable'" :label="field.label">
    <VarSelect
      :model-value="Array.isArray(modelValue) ? modelValue : undefined"
      @update:model-value="modelValue = $event"
    />
  </ElFormItem>
  <InputVarsField v-else-if="field.type === 'input-vars'" />
  <component
    :is="resolved.component"
    v-else-if="resolved.component"
    :label="field.label"
    :placeholder="field.placeholder"
    :options="field.options"
    :rows="field.rows"
    :hint="field.hint"
    :mode="field.type === 'json' ? 'json' : field.type === 'code' ? 'code' : undefined"
    :model-value="modelValue"
    @update:model-value="modelValue = $event"
  />
  <p v-if="field.hint" class="field-renderer__hint">{{ field.hint }}</p>
</template>

<style scoped>
.field-renderer__hint {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
}
</style>
