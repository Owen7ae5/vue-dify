<script setup lang="ts">
import { ElButton, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { useHostOptions } from '@mg/worker-flow-nodes/ui/composables/useHostOptions'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { useWorkflowHost } from '@mg/worker-flow-nodes/core/host'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit, list } = usePanelCommit(BlockEnum.KnowledgeRetrieval)
const datasets = list('dataset_ids', () => `dataset_${(data.value?.dataset_ids?.length ?? 0) + 1}`)

const host = useWorkflowHost()
const {
  options: datasetOptions,
  loading: datasetsLoading,
  hasLoader: hasDatasets,
} = useHostOptions(host.listDatasets)
</script>

<template>
  <PanelShell>
    <div class="knowledge-retrieval-panel">
      <h3>查询变量</h3>
      <VarSelect
        :model-value="data?.query_variable_selector"
        @update:model-value="commit({ query_variable_selector: $event })"
      />
      <FieldIssue field="query_variable_selector" />
      <ElFormItem label="检索模式">
        <ElSelect
          :model-value="data?.retrieval_mode ?? 'multiple'"
          @update:model-value="commit({ retrieval_mode: $event as 'single' | 'multiple' })"
        >
          <ElOption label="单路检索" value="single" />
          <ElOption label="多路检索" value="multiple" />
        </ElSelect>
      </ElFormItem>

      <div class="knowledge-retrieval-panel__row">
        <h3>知识库</h3>
        <ElButton
          native-type="button"
          text
          class="knowledge-retrieval-panel__link"
          @click="datasets.add()"
        >
          添加
        </ElButton>
      </div>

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
        <ElInput v-else :model-value="item" @update:model-value="datasets.replace(index, $event)" />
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
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.knowledge-retrieval-panel {
  @include fields.fields;
}
</style>
