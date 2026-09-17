<script setup lang="ts">
import { computed } from 'vue'
import { ElOption, ElOptionGroup, ElSelect } from 'element-plus'
import type { NodeOutPutVar, ValueSelector } from '@mg/worker-flow-core/types/workflow'
import { tryUsePanelHost } from '../../host/panel-host'
import { createVariableResolver } from '@mg/worker-flow-core/domain/variable/index'

const props = defineProps<{
  variables?: NodeOutPutVar[]
}>()
const modelValue = defineModel<ValueSelector>({ default: () => [] })
const host = tryUsePanelHost()
const resolver = createVariableResolver(host?.rules)
const groups = computed(() => {
  if (props.variables) return props.variables
  if (!host) return []
  const id = host.nodeId.value
  return id ? resolver.resolve(host.graph.value, id) : []
})

const current = computed(() => modelValue.value.join('::'))

function onChange(raw: string | undefined | null) {
  modelValue.value = raw ? String(raw).split('::') : []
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
        :value="`${group.nodeId}::${item.variable}`"
      />
    </ElOptionGroup>
  </ElSelect>
</template>

<style scoped>
.var-select {
  width: 100%;
}
</style>
