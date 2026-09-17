<script setup lang="ts">
import { ElCheckbox, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { COMPARISON_OPERATORS } from '@mg/worker-flow-core/constants/workflow'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.ListFilter)

function patchLimit(size: number) {
  commit({ limit: { enabled: data.value?.limit?.enabled ?? true, size } })
}
</script>

<template>
  <PanelShell>
    <h3>列表变量</h3>
    <VarSelect :model-value="data?.variable" @update:model-value="commit({ variable: $event })" />
    <FieldIssue field="variable" />
    <ElFormItem label="过滤">
      <ElCheckbox
        :model-value="data?.filter_by?.enabled ?? false"
        @update:model-value="
          commit({
            filter_by: {
              enabled: Boolean($event),
              conditions: data?.filter_by?.conditions ?? [
                { key: '', comparison_operator: '>', value: '' },
              ],
            },
          })
        "
      >
        启用
      </ElCheckbox>
    </ElFormItem>
    <template v-if="data?.filter_by?.enabled">
      <ElInput
        :model-value="data.filter_by.conditions?.[0]?.key ?? ''"
        placeholder="字段"
        @update:model-value="
          commit({
            filter_by: {
              enabled: true,
              conditions: [
                {
                  key: $event,
                  comparison_operator: data.filter_by?.conditions?.[0]?.comparison_operator ?? '>',
                  value: data.filter_by?.conditions?.[0]?.value ?? '',
                },
              ],
            },
          })
        "
      />
      <ElSelect
        :model-value="data.filter_by.conditions?.[0]?.comparison_operator ?? '>'"
        @update:model-value="
          commit({
            filter_by: {
              enabled: true,
              conditions: [
                {
                  key: data.filter_by?.conditions?.[0]?.key ?? '',
                  comparison_operator: $event,
                  value: data.filter_by?.conditions?.[0]?.value ?? '',
                },
              ],
            },
          })
        "
      >
        <ElOption v-for="op in COMPARISON_OPERATORS" :key="op" :label="op" :value="op" />
      </ElSelect>
    </template>
    <ElFormItem label="截取数量">
      <ElCheckbox
        :model-value="data?.limit?.enabled ?? true"
        @update:model-value="
          commit({ limit: { enabled: Boolean($event), size: data?.limit?.size ?? 10 } })
        "
      >
        启用
      </ElCheckbox>
      <ElInput
        type="number"
        :min="1"
        :model-value="String(data?.limit?.size ?? 10)"
        @update:model-value="patchLimit(Number($event) || 1)"
      />
    </ElFormItem>
  </PanelShell>
</template>
