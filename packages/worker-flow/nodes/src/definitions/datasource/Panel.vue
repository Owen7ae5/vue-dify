<script setup lang="ts">
import { ElFormItem, ElInput } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.DataSource)
</script>

<template>
  <PanelShell>
    <ElFormItem label="Provider 类型">
      <ElInput
        :model-value="data?.provider_type ?? ''"
        placeholder="notion / s3 / ..."
        @update:model-value="commit({ provider_type: $event })"
      />
    </ElFormItem>
    <ElFormItem label="数据源标识">
      <ElInput
        :model-value="data?.datasource_name ?? ''"
        @update:model-value="
          commit({ datasource_name: $event, datasource_label: data?.datasource_label || $event })
        "
      />
    </ElFormItem>
    <FieldIssue field="datasource_name" />
    <ElFormItem label="插件 ID">
      <ElInput
        :model-value="data?.plugin_id ?? ''"
        @update:model-value="commit({ plugin_id: $event })"
      />
    </ElFormItem>
    <ElFormItem label="文件后缀（逗号分隔）">
      <ElInput
        :model-value="(data?.fileExtensions ?? []).join(',')"
        @update:model-value="
          commit({
            fileExtensions: $event
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean),
          })
        "
      />
    </ElFormItem>
  </PanelShell>
</template>
