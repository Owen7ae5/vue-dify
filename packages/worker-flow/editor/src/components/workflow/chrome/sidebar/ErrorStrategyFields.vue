<script setup lang="ts">
import { computed } from 'vue'
import { ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import { usePanelHost } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { ErrorHandleType } from '@mg/worker-flow-core/types/workflow'

const host = usePanelHost()
const disabled = computed(() => host.disabled?.value ?? false)
const data = computed(
  () =>
    host.data.value as {
      error_strategy?: ErrorHandleType
      retry_config?: { max_retries: number; retry_interval: number }
    } | null,
)
const strategy = computed(() => data.value?.error_strategy ?? ErrorHandleType.none)

function patch(next: {
  error_strategy?: ErrorHandleType
  retry_config?: { max_retries: number; retry_interval: number }
}) {
  host.commit(next)
}
</script>

<template>
  <ElFormItem v-if="data" label="错误策略">
    <ElSelect
      :model-value="strategy"
      :disabled="disabled"
      @update:model-value="patch({ error_strategy: $event as ErrorHandleType })"
    >
      <ElOption label="无" :value="ErrorHandleType.none" />
      <ElOption label="出错继续" :value="ErrorHandleType.continueOnError" />
      <ElOption label="重试" :value="ErrorHandleType.retry" />
      <ElOption label="默认值" :value="ErrorHandleType.defaultValue" />
    </ElSelect>
  </ElFormItem>
  <template v-if="strategy === ErrorHandleType.retry">
    <ElFormItem label="最大重试">
      <ElInput
        type="number"
        :min="1"
        :disabled="disabled"
        :model-value="String(data?.retry_config?.max_retries ?? 3)"
        @update:model-value="
          patch({
            error_strategy: ErrorHandleType.retry,
            retry_config: {
              max_retries: Number($event) || 1,
              retry_interval: data?.retry_config?.retry_interval ?? 1000,
            },
          })
        "
      />
    </ElFormItem>
    <ElFormItem label="重试间隔（ms）">
      <ElInput
        type="number"
        :min="0"
        :disabled="disabled"
        :model-value="String(data?.retry_config?.retry_interval ?? 1000)"
        @update:model-value="
          patch({
            error_strategy: ErrorHandleType.retry,
            retry_config: {
              max_retries: data?.retry_config?.max_retries ?? 3,
              retry_interval: Number($event) || 0,
            },
          })
        "
      />
    </ElFormItem>
  </template>
</template>
