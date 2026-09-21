<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { PanelVarList } from '@mg/worker-flow-nodes/ui/_base/variable'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/controls'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { createVariableResolver } from '@mg/worker-flow-core/domain/variable/index'

const { data, host, list } = usePanelCommit(BlockEnum.End)
const resolver = createVariableResolver(host.rules)

const upstream = computed(() => {
  const id = host.nodeId.value
  return id ? resolver.resolve(host.graph.value, id) : []
})

const disabled = computed(() => host.disabled?.value ?? false)

const outputs = list('outputs', () => {
  const first = upstream.value[0]
  return {
    variable: `result_${(data.value?.outputs?.length ?? 0) + 1}`,
    value_selector: first ? [first.nodeId, first.vars[0]?.variable ?? ''] : [],
  }
})
</script>

<template>
  <PanelShell :gap="12">
    <PanelField title="输出变量" required>
      <template #operations>
        <ElButton
          native-type="button"
          text
          size="small"
          class="end-panel__add"
          aria-label="添加输出变量"
          :disabled="disabled"
          @click="outputs.add()"
        >
          <Plus :size="16" />
        </ElButton>
      </template>
      <PanelVarList
        :model-value="outputs.items"
        :readonly="disabled"
        @update:model-value="outputs.set"
      />
      <FieldIssue field="outputs" />
    </PanelField>
  </PanelShell>
</template>

<style scoped>
.end-panel__add {
  --el-button-text-color: var(--el-text-color-secondary);
  --el-button-hover-text-color: var(--el-text-color-regular);
  --el-button-hover-bg-color: var(--el-fill-color);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
}
</style>
