<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElFormItem, ElInput } from 'element-plus'
import type { NodeOutPutVar } from '@mg/worker-flow-core/types/workflow'
import { useUpstreamVariables } from '../../composables/useUpstreamVariables'

const props = defineProps<{
  variables?: NodeOutPutVar[]
  label?: string
  placeholder?: string
}>()
const emit = defineEmits<{ change: [value: string] }>()
const modelValue = defineModel<string>()
const { host, resolver, groups } = useUpstreamVariables({ variables: () => props.variables })
const disabled = computed(() => host?.disabled?.value ?? false)

const flatVariables = computed(() => {
  const result: Array<{ key: string; nodeId: string; title: string; variable: string }> = []
  for (const group of groups.value) {
    for (const item of group.vars) {
      result.push({
        key: `${group.nodeId}-${item.variable}`,
        nodeId: group.nodeId,
        title: group.title,
        variable: item.variable,
      })
    }
  }
  return result
})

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
    <div v-if="flatVariables.length" class="variable-input__picker">
      <ElButton
        v-for="item in flatVariables"
        :key="item.key"
        native-type="button"
        size="small"
        plain
        :disabled="disabled"
        :title="item.title"
        class="variable-input__chip"
        @click="insert(item.nodeId, item.variable)"
      >
        <span class="variable-input__chip-text">{{ item.variable }}</span>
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
