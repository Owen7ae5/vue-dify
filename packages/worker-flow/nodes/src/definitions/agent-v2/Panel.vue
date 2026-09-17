<script setup lang="ts">
import { ElButton, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit, list } = usePanelCommit(BlockEnum.AgentV2)
const outputs = list('agent_declared_outputs', () => ({
  name: `out_${(data.value?.agent_declared_outputs?.length ?? 0) + 1}`,
  type: 'string',
  description: '',
}))
</script>

<template>
  <PanelShell>
    <div class="agent-v2-panel">
      <ElFormItem label="绑定类型">
        <ElSelect
          :model-value="data?.agent_binding?.binding_type ?? 'roster_agent'"
          @update:model-value="
            commit({
              agent_binding: {
                binding_type: $event as 'roster_agent' | 'inline_agent',
                agent_id: data?.agent_binding?.agent_id ?? '',
                current_snapshot_id: data?.agent_binding?.current_snapshot_id ?? '',
              },
            })
          "
        >
          <ElOption label="Roster Agent" value="roster_agent" />
          <ElOption label="Inline Agent" value="inline_agent" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="Agent ID">
        <ElInput
          :model-value="data?.agent_binding?.agent_id ?? ''"
          @update:model-value="
            commit({
              agent_binding: {
                binding_type: data?.agent_binding?.binding_type ?? 'roster_agent',
                agent_id: $event,
                current_snapshot_id: data?.agent_binding?.current_snapshot_id ?? '',
              },
            })
          "
        />
      </ElFormItem>
      <ElFormItem label="任务">
        <ElInput
          type="textarea"
          :rows="4"
          :model-value="data?.agent_task ?? ''"
          @update:model-value="commit({ agent_task: $event })"
        />
      </ElFormItem>
      <FieldIssue field="agent_task" />
      <div class="agent-v2-panel__row">
        <h3>声明输出</h3>
        <ElButton native-type="button" text class="agent-v2-panel__link" @click="outputs.add()">
          添加
        </ElButton>
      </div>
      <div v-for="(item, index) in outputs.items" :key="index" class="agent-v2-panel__card">
        <ElInput
          :model-value="item.name"
          placeholder="字段名"
          @update:model-value="outputs.update(index, { name: $event })"
        />
        <ElInput
          :model-value="item.type"
          placeholder="类型"
          @update:model-value="outputs.update(index, { type: $event })"
        />
        <ElButton
          native-type="button"
          text
          type="danger"
          class="agent-v2-panel__danger"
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

.agent-v2-panel {
  @include fields.fields;
}
</style>
