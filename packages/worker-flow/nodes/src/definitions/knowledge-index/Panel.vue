<script setup lang="ts">
import { ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.KnowledgeBase)
</script>

<template>
  <PanelShell>
    <ElFormItem label="待索引变量">
      <VarSelect
        :model-value="data?.index_chunk_variable_selector"
        @update:model-value="commit({ index_chunk_variable_selector: $event })"
      />
    </ElFormItem>
    <FieldIssue field="index_chunk_variable_selector" />
    <ElFormItem label="切片结构">
      <ElSelect
        :model-value="data?.chunk_structure ?? 'text_model'"
        @update:model-value="
          commit({ chunk_structure: $event as 'text_model' | 'hierarchical_model' | 'qa_model' })
        "
      >
        <ElOption label="文本" value="text_model" />
        <ElOption label="层级" value="hierarchical_model" />
        <ElOption label="问答" value="qa_model" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="索引策略">
      <ElSelect
        :model-value="data?.indexing_technique ?? 'high_quality'"
        @update:model-value="commit({ indexing_technique: $event as 'economy' | 'high_quality' })"
      >
        <ElOption label="经济" value="economy" />
        <ElOption label="高质量" value="high_quality" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="Embedding Provider">
      <ElInput
        :model-value="data?.embedding_model_provider ?? ''"
        @update:model-value="commit({ embedding_model_provider: $event })"
      />
    </ElFormItem>
    <ElFormItem label="Embedding 模型">
      <ElInput
        :model-value="data?.embedding_model ?? ''"
        @update:model-value="commit({ embedding_model: $event })"
      />
    </ElFormItem>
  </PanelShell>
</template>
