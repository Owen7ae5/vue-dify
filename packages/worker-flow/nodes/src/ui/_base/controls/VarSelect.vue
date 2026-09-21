<script setup lang="ts">
import { computed } from 'vue'
import { ElOption, ElOptionGroup, ElSelect } from 'element-plus'
import type { NodeOutPutVar, ValueSelector } from '@mg/worker-flow-core/types/workflow'
import { useUpstreamVariables } from '../../composables/useUpstreamVariables'

const props = defineProps<{
  variables?: NodeOutPutVar[]
}>()
const modelValue = defineModel<ValueSelector>({ default: () => [] })
const { groups } = useUpstreamVariables({ variables: () => props.variables })

const current = computed(() =>
  modelValue.value.length ? JSON.stringify(modelValue.value) : undefined,
)

function onChange(raw: string | undefined | null) {
  try {
    modelValue.value = raw ? (JSON.parse(raw) as ValueSelector) : []
  } catch {
    modelValue.value = []
  }
}
</script>

<template>
  <ElSelect
    :model-value="current || undefined"
    placeholder="选择变量"
    clearable
    class="var-select"
    @update:model-value="onChange"
  >
    <ElOptionGroup v-for="group in groups" :key="group.nodeId" :label="group.title">
      <ElOption
        v-for="item in group.vars"
        :key="`${group.nodeId}-${item.variable}`"
        :label="`${group.title} / ${item.variable}`"
        :value="JSON.stringify([group.nodeId, item.variable])"
      />
    </ElOptionGroup>
  </ElSelect>
</template>

<style scoped>
.var-select {
  width: 100%;
}
</style>
