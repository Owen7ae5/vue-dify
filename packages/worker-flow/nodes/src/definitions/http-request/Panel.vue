<script setup lang="ts">
import { ElCheckbox, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/fields'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.HttpRequest)
</script>

<template>
  <PanelShell>
    <PanelField title="请求">
      <ElFormItem>
        <ElSelect
          :model-value="data?.method ?? 'get'"
          @update:model-value="commit({ method: $event })"
        >
          <ElOption label="GET" value="get" />
          <ElOption label="POST" value="post" />
          <ElOption label="PUT" value="put" />
          <ElOption label="PATCH" value="patch" />
          <ElOption label="DELETE" value="delete" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem>
        <ElInput
          :model-value="data?.url ?? ''"
          placeholder="https://api.example.com"
          @update:model-value="commit({ url: $event })"
        />
      </ElFormItem>
      <FieldIssue field="url" />
      <ElFormItem label="Headers">
        <ElInput
          type="textarea"
          :model-value="data?.headers ?? ''"
          :rows="3"
          placeholder="Content-Type: application/json"
          @update:model-value="commit({ headers: $event })"
        />
      </ElFormItem>
      <ElFormItem label="Query">
        <ElInput
          type="textarea"
          :model-value="data?.params ?? ''"
          :rows="3"
          @update:model-value="commit({ params: $event })"
        />
      </ElFormItem>
      <ElFormItem label="Body">
        <ElInput
          type="textarea"
          :model-value="data?.body?.data ?? ''"
          :rows="4"
          @update:model-value="commit({ body: { type: 'raw-text', data: $event } })"
        />
      </ElFormItem>
      <ElFormItem label="鉴权类型">
        <ElSelect
          :model-value="data?.authorization?.type ?? 'none'"
          @update:model-value="
            commit({ authorization: { type: $event, config: data?.authorization?.config ?? {} } })
          "
        >
          <ElOption label="无" value="none" />
          <ElOption label="API Key" value="api-key" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="连接超时（秒）">
        <ElInput
          type="number"
          :model-value="String(data?.timeout?.max_connect_timeout ?? 10)"
          @update:model-value="
            commit({
              timeout: {
                ...data?.timeout,
                max_connect_timeout: Number($event) || 10,
              },
            })
          "
        />
      </ElFormItem>
      <ElFormItem>
        <ElCheckbox
          :model-value="data?.ssl_verify ?? true"
          @update:model-value="commit({ ssl_verify: Boolean($event) })"
        >
          校验 SSL
        </ElCheckbox>
      </ElFormItem>
    </PanelField>
  </PanelShell>
</template>
