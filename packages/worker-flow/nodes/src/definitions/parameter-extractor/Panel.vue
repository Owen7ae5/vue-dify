<script setup lang="ts">
import { ElButton, ElInput, ElOption, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarSelect } from '@mg/worker-flow-nodes/ui/_base/fields'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit, list } = usePanelCommit(BlockEnum.ParameterExtractor)
const params = list('parameters', () => ({
  name: `param_${(data.value?.parameters?.length ?? 0) + 1}`,
  type: 'string',
  description: '',
  required: true,
}))
</script>

<template>
  <PanelShell>
    <div class="parameter-extractor-panel">
      <PanelField title="查询变量">
        <VarSelect :model-value="data?.query" @update:model-value="commit({ query: $event })" />
        <FieldIssue field="query" />
        <FieldIssue field="model" />
        <ElSelect
          :model-value="data?.reasoning_mode ?? 'function_call'"
          @update:model-value="commit({ reasoning_mode: $event as 'prompt' | 'function_call' })"
        >
          <ElOption label="Function Call" value="function_call" />
          <ElOption label="Prompt" value="prompt" />
        </ElSelect>
      </PanelField>
      <PanelField title="指令">
        <ElInput
          type="textarea"
          :model-value="data?.instruction ?? ''"
          :rows="4"
          @update:model-value="commit({ instruction: $event })"
        />
      </PanelField>
      <PanelField title="提取参数">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="parameter-extractor-panel__add"
            aria-label="添加参数"
            @click="params.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
        <div
          v-for="(item, index) in params.items"
          :key="index"
          class="parameter-extractor-panel__card"
        >
          <ElInput
            :model-value="item.name"
            placeholder="参数名"
            @update:model-value="params.update(index, { name: $event })"
          />
          <ElSelect
            :model-value="item.type"
            @update:model-value="params.update(index, { type: $event })"
          >
            <ElOption label="string" value="string" />
            <ElOption label="number" value="number" />
            <ElOption label="object" value="object" />
          </ElSelect>
          <ElInput
            :model-value="item.description"
            placeholder="描述"
            @update:model-value="params.update(index, { description: $event })"
          />
          <ElButton
            native-type="button"
            text
            type="danger"
            class="parameter-extractor-panel__danger"
            @click="params.remove(index)"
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

.parameter-extractor-panel {
  @include fields.fields;
}
</style>
