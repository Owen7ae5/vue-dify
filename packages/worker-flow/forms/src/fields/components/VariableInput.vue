<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElFormItem, ElInput } from 'element-plus'
import { createVariableResolver } from '@mg/worker-flow-core/domain/variable'
import type { NodeOutPutVar } from '@mg/worker-flow-core/types/workflow'
import { tryUsePanelHost } from '@mg/worker-flow-forms/host/index'

defineProps<{
  variables?: NodeOutPutVar[]
  label?: string
  placeholder?: string
}>()
const emit = defineEmits<{ change: [value: string] }>()
const modelValue = defineModel<string>()
const host = tryUsePanelHost()
const resolver = createVariableResolver(host?.rules)
const disabled = computed(() => host?.disabled?.value ?? false)

function write(value: string) {
  modelValue.value = value
  emit('change', value)
}

function insert(nodeId: string, variable: string) {
  const token = resolver.serializeTokens([{ kind: 'variable', nodeId, variable }])
  write(`${modelValue.value ?? ''}${token}`)
}
</script>
<template>
  <div class="variable-input">
    <ElFormItem :label="label">
      <ElInput
        type="textarea"
        :model-value="modelValue ?? ''"
        :placeholder="placeholder"
        :rows="6"
        @update:model-value="write"
      />
    </ElFormItem>
    <div v-if="variables?.length" class="variable-input__picker">
      <ElButton
        v-for="group in variables"
        :key="group.nodeId"
        native-type="button"
        size="small"
        plain
        :disabled="disabled"
        :title="group.title"
        class="variable-input__chip"
        @click="insert(group.nodeId, group.vars[0]?.variable ?? '')"
      >
        <span class="variable-input__chip-text">{{ group.title }}</span>
      </ElButton>
    </div>
  </div>
</template>
<style lang="scss" scoped>
.variable-input {
  display: flex;
  flex-direction: column;
  gap: 8px;

  &__picker {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  &__chip {
    min-width: 0;
    max-width: 100%;
    height: auto;
    min-height: 0;
    padding: 4px 10px;
    margin: 0;
  }

  &__chip-text {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 400;
    line-height: 1.4;
  }
}
</style>
