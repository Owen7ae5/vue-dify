<script setup lang="ts">
import { ElCheckbox, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum, ErrorHandleMode } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.Iteration)
</script>

<template>
  <PanelShell>
    <h3>输入数组</h3>
    <p>选择要逐项迭代的上游数组变量，内部起点会提供 item / index。</p>
    <VarSelect
      :model-value="data?.iterator_selector"
      @update:model-value="commit({ iterator_selector: $event })"
    />
    <FieldIssue field="iterator_selector" />
    <h3>输出变量</h3>
    <p>选择迭代体内要收集为数组的变量。</p>
    <VarSelect
      :model-value="data?.output_selector"
      @update:model-value="commit({ output_selector: $event })"
    />
    <ElFormItem>
      <ElCheckbox
        :model-value="data?.is_parallel ?? false"
        @update:model-value="commit({ is_parallel: Boolean($event) })"
      >
        并行
      </ElCheckbox>
    </ElFormItem>
    <ElFormItem v-if="data?.is_parallel" label="并行数">
      <ElInput
        type="number"
        :min="1"
        :model-value="String(data?.parallel_nums ?? 1)"
        @update:model-value="commit({ parallel_nums: Number($event) || 1 })"
      />
    </ElFormItem>
    <ElFormItem label="错误处理">
      <ElSelect
        :model-value="data ? (data.error_handle_mode ?? ErrorHandleMode.terminated) : undefined"
        @update:model-value="commit({ error_handle_mode: $event })"
      >
        <ElOption label="终止" :value="ErrorHandleMode.terminated" />
        <ElOption label="出错继续" :value="ErrorHandleMode.continueOnError" />
        <ElOption label="丢弃异常输出" :value="ErrorHandleMode.removeAbnormalOutput" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem>
      <ElCheckbox
        :model-value="data?.flatten_output ?? false"
        @update:model-value="commit({ flatten_output: Boolean($event) })"
      >
        展平输出
      </ElCheckbox>
    </ElFormItem>
  </PanelShell>
</template>
