<script setup lang="ts">
import { ElButton, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarSelect } from '@mg/worker-flow-nodes/ui/_base/controls'
import { useHostOptions } from '@mg/worker-flow-nodes/ui/composables/useHostOptions'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'
import { useWorkflowOptionHost } from '@mg/worker-flow-nodes/core/host'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit, list } = usePanelCommit(BlockEnum.KnowledgeRetrieval)
const datasets = list('dataset_ids', () => `dataset_${(data.value?.dataset_ids?.length ?? 0) + 1}`)

const host = useWorkflowOptionHost()
const {
  options: datasetOptions,
  loading: datasetsLoading,
  hasLoader: hasDatasets,
} = useHostOptions(host.listDatasets)
</script>

<template>
  <PanelShell>
    <div class="knowledge-retrieval-panel">
      <PanelField title="查询变量">
        <VarSelect
          :model-value="data?.query_variable_selector"
          @update:model-value="commit({ query_variable_selector: $event })"
        />
        <FieldIssue field="query_variable_selector" />
      </PanelField>
      <ElFormItem label="检索模式">
        <ElSelect
          :model-value="data?.retrieval_mode ?? 'multiple'"
          @update:model-value="commit({ retrieval_mode: $event as 'single' | 'multiple' })"
        >
          <ElOption label="单路检索" value="single" />
          <ElOption label="多路检索" value="multiple" />
        </ElSelect>
      </ElFormItem>

      <PanelField title="知识库">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="knowledge-retrieval-panel__add"
            aria-label="添加知识库"
            @click="datasets.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
        <div
          v-for="(item, index) in datasets.items"
          :key="index"
          class="knowledge-retrieval-panel__card"
        >
          <!-- 宿主注入了 listDatasets → 下拉选择；否则退化为文本输入 -->
          <ElSelect
            v-if="hasDatasets"
            :model-value="item"
            :loading="datasetsLoading"
            filterable
            allow-create
            placeholder="选择知识库"
            @update:model-value="datasets.replace(index, $event)"
          >
            <ElOption
              v-for="opt in datasetOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
          <ElInput
            v-else
            :model-value="item"
            @update:model-value="datasets.replace(index, $event)"
          />
          <ElButton
            native-type="button"
            text
            type="danger"
            class="knowledge-retrieval-panel__danger"
            @click="datasets.remove(index)"
          >
            删除
          </ElButton>
        </div>
        <FieldIssue field="dataset_ids" />
      </PanelField>

      <ElFormItem label="Top K">
        <ElInput
          type="number"
          :model-value="String(data?.multiple_retrieval_config?.top_k ?? 4)"
          @update:model-value="
            commit({
              multiple_retrieval_config: {
                ...data?.multiple_retrieval_config,
                top_k: Number($event) || 4,
              },
            })
          "
        />
      </ElFormItem>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-nodes/ui/_base/panel/fields.scss' as fields;

.knowledge-retrieval-panel {
  @include fields.fields;
}
</style>
