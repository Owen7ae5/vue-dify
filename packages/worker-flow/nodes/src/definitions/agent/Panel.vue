<script setup lang="ts">
import { ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/fields'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.Agent)

function patchParams(field: 'instruction' | 'max_iteration', value: string | number) {
  const current = data.value?.agent_parameters
  commit({
    agent_parameters: {
      model: current?.model,
      instruction: field === 'instruction' ? String(value) : (current?.instruction ?? ''),
      max_iteration: field === 'max_iteration' ? Number(value) : (current?.max_iteration ?? 5),
      tools: current?.tools ?? [],
    },
  })
}
</script>

<template>
  <PanelShell>
    <ElFormItem label="策略">
      <ElSelect
        :model-value="data?.agent_strategy_name ?? 'function_calling'"
        @update:model-value="commit({ agent_strategy_name: $event })"
      >
        <ElOption label="Function Calling" value="function_calling" />
        <ElOption label="ReAct" value="react" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="策略提供商">
      <ElInput
        :model-value="data?.agent_strategy_provider_name ?? ''"
        @update:model-value="commit({ agent_strategy_provider_name: $event })"
      />
    </ElFormItem>
    <FieldIssue field="model" />
    <ElFormItem label="模型">
      <ElInput
        :model-value="data?.agent_parameters?.model?.name ?? ''"
        placeholder="gpt-4o"
        @update:model-value="
          commit({
            agent_parameters: {
              ...data?.agent_parameters,
              model: {
                provider: data?.agent_parameters?.model?.provider ?? '',
                name: $event,
                mode: data?.agent_parameters?.model?.mode ?? 'chat',
              },
            },
          })
        "
      />
    </ElFormItem>
    <PanelField title="指令">
      <ElFormItem>
        <ElInput
          type="textarea"
          :model-value="data?.agent_parameters?.instruction ?? ''"
          :rows="5"
          @update:model-value="patchParams('instruction', $event)"
        />
      </ElFormItem>
    </PanelField>
  </PanelShell>
</template>
