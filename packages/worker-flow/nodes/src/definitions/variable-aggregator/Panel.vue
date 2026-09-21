<script setup lang="ts">
import { ElButton, ElFormItem, ElOption, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarSelect } from '@mg/worker-flow-nodes/ui/_base/fields'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

const { data, commit, list } = usePanelCommit(BlockEnum.VariableAggregator)
const vars = list('variables', () => [])
</script>

<template>
  <PanelShell>
    <div class="variable-aggregator-panel">
      <ElFormItem label="输出类型">
        <ElSelect
          :model-value="data?.output_type ?? VarType.string"
          @update:model-value="commit({ output_type: $event as VarType })"
        >
          <ElOption label="string" :value="VarType.string" />
          <ElOption label="number" :value="VarType.number" />
          <ElOption label="object" :value="VarType.object" />
          <ElOption label="any" :value="VarType.any" />
        </ElSelect>
      </ElFormItem>
      <PanelField title="聚合变量">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="variable-aggregator-panel__add"
            aria-label="添加聚合变量"
            @click="vars.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
        <FieldIssue field="variables" />
        <div
          v-for="(item, index) in vars.items"
          :key="index"
          class="variable-aggregator-panel__card"
        >
          <VarSelect :model-value="item" @update:model-value="vars.replace(index, $event)" />
          <ElButton
            native-type="button"
            text
            type="danger"
            class="variable-aggregator-panel__danger"
            @click="vars.remove(index)"
          >
            删除
          </ElButton>
        </div>
      </PanelField>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-nodes/ui/_base/panel/fields.scss' as fields;

.variable-aggregator-panel {
  @include fields.fields;
}
</style>
