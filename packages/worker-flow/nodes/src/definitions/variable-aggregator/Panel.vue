<script setup lang="ts">
import { ElButton, ElFormItem, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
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
      <div class="variable-aggregator-panel__row">
        <h3>聚合变量</h3>
        <ElButton
          native-type="button"
          text
          class="variable-aggregator-panel__link"
          @click="vars.add()"
        >
          添加
        </ElButton>
      </div>
      <FieldIssue field="variables" />
      <div v-for="(item, index) in vars.items" :key="index" class="variable-aggregator-panel__card">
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
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.variable-aggregator-panel {
  @include fields.fields;
}
</style>
