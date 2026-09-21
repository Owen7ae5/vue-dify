<script setup lang="ts">
import { computed } from 'vue'
import { Variable } from '@lucide/vue'
import BlockIcon from '@mg/worker-flow-nodes/ui/BlockIcon/index.vue'
import type { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  variables: string[]
  nodeType?: BlockEnum
  nodeTitle?: string
  variableType?: VarType
}>()

defineOptions({ name: 'VariableLabelInNode' })

const varName = computed(() => props.variables[props.variables.length - 1] ?? '')
const hasNodeLabel = computed(() => Boolean(props.nodeType || props.nodeTitle))
</script>

<template>
  <div class="variable-label-in-node">
    <template v-if="hasNodeLabel">
      <BlockIcon v-if="nodeType" :type="nodeType" size="sm" />
      <span class="variable-label-in-node__node-title">{{ nodeTitle }}</span>
      <span class="variable-label-in-node__divider">/</span>
    </template>
    <Variable :size="12" class="variable-label-in-node__var-icon" />
    <span class="variable-label-in-node__name">{{ varName }}</span>
    <span v-if="variableType" class="variable-label-in-node__type">{{ variableType }}</span>
  </div>
</template>

<style scoped>
.variable-label-in-node {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  width: 100%;
  height: 24px;
  max-width: 100%;
  padding: 0 4px;
  border: 0.5px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-light);
}

.variable-label-in-node__node-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.variable-label-in-node__divider {
  flex: none;
  font-size: 12px;
  color: var(--el-border-color-darker);
}

.variable-label-in-node__var-icon {
  flex: none;
  color: var(--el-color-primary);
}

.variable-label-in-node__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 500;
  color: var(--el-text-color-regular);
}

.variable-label-in-node__type {
  flex: none;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  text-transform: capitalize;
}
</style>
