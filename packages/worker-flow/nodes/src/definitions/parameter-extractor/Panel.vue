<script setup lang="ts">
import { ElButton, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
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
      <h3>查询变量</h3>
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
      <h3>指令</h3>
      <ElInput
        type="textarea"
        :model-value="data?.instruction ?? ''"
        :rows="4"
        @update:model-value="commit({ instruction: $event })"
      />
      <div class="parameter-extractor-panel__row">
        <h3>提取参数</h3>
        <ElButton
          native-type="button"
          text
          class="parameter-extractor-panel__link"
          @click="params.add()"
        >
          添加
        </ElButton>
      </div>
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
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.parameter-extractor-panel {
  @include fields.fields;
}
</style>
