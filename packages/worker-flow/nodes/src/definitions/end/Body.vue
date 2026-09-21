<script setup lang="ts">
import { computed } from 'vue'
import VariableLabelInNode from '@mg/worker-flow-nodes/ui/VariableLabelInNode.vue'
import { useNodeView } from '@mg/worker-flow-nodes/ui/bodies/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { VarType } from '@mg/worker-flow-core/types/workflow'

defineOptions({ name: 'EndNodeBody' })

const { data, upstreamVars } = useNodeView(BlockEnum.End)
const groups = computed(() => upstreamVars())

type EndOutputRow = {
  key: string
  selector: string[]
  nodeType?: BlockEnum
  nodeTitle?: string
  varType?: VarType
}

// 上游 end/node.tsx：只显示 value_selector 非空的输出，且展示的是被引用的上游变量而非输出名本身。
const rows = computed<EndOutputRow[]>(() => {
  const list = data.value.outputs ?? []
  return list
    .filter((item) => item.value_selector.length > 0)
    .map((item) => {
      const [nodeId, ...rest] = item.value_selector
      const group = groups.value.find((g) => g.nodeId === nodeId)
      const varName = rest[rest.length - 1] ?? ''
      const info = group?.vars.find((v) => v.variable === varName)
      return {
        key: item.variable,
        selector: item.value_selector,
        nodeType: group?.nodeType,
        nodeTitle: group?.title,
        varType: info?.type,
      }
    })
})
</script>

<template>
  <div v-if="rows.length" class="end-body">
    <VariableLabelInNode
      v-for="row in rows"
      :key="row.key"
      :variables="row.selector"
      :node-type="row.nodeType"
      :node-title="row.nodeTitle"
      :variable-type="row.varType"
    />
  </div>
</template>

<style scoped>
.end-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
}
</style>
