<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElFormItem, ElInput } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { createVariableResolver } from '@mg/worker-flow-core/domain/variable/index'
import type { ValueSelector } from '@mg/worker-flow-core/types/workflow'

const { data, host, list } = usePanelCommit(BlockEnum.End)
const resolver = createVariableResolver(host.rules)

const upstream = computed(() => {
  const id = host.nodeId.value
  return id ? resolver.resolve(host.graph.value, id) : []
})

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
    <div class="end-panel">
      <div class="end-panel__row">
        <h3>输出变量</h3>
        <ElButton native-type="button" text class="end-panel__link" @click="outputs.add()">
          添加
        </ElButton>
      </div>
      <FieldIssue field="outputs" />

      <div v-for="(item, index) in outputs.items" :key="index" class="end-panel__card">
        <ElFormItem label="变量名">
          <ElInput
            :model-value="item.variable"
            @update:model-value="outputs.update(index, { variable: $event })"
          />
        </ElFormItem>
        <ElFormItem label="引用">
          <VarSelect
            :model-value="item.value_selector as ValueSelector | undefined"
            @update:model-value="outputs.update(index, { value_selector: $event })"
          />
        </ElFormItem>
        <ElButton
          native-type="button"
          text
          type="danger"
          class="end-panel__danger"
          @click="outputs.remove(index)"
        >
          删除
        </ElButton>
      </div>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.end-panel {
  @include fields.fields;
}
</style>
