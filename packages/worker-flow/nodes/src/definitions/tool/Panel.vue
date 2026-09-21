<script setup lang="ts">
import { ElButton, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/controls'
import { useHostOptions } from '@mg/worker-flow-nodes/ui/composables/useHostOptions'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'
import { useWorkflowOptionHost } from '@mg/worker-flow-nodes/core/host'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { ToolParameterValue } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.Tool)
const host = useWorkflowOptionHost()

const {
  options: toolOptions,
  loading: toolsLoading,
  hasLoader: hasTools,
} = useHostOptions(host.listTools)

function params() {
  return Object.entries(data.value?.tool_parameters ?? {}).map(([name, item]) => ({
    name,
    ...item,
  }))
}

function writeParams(next: Array<{ name: string } & ToolParameterValue>) {
  const tool_parameters: Record<string, ToolParameterValue> = {}
  for (const item of next) {
    if (!item.name.trim()) continue
    tool_parameters[item.name] = { type: item.type, value: item.value }
  }
  commit({ tool_parameters })
}

function addParam() {
  writeParams([...params(), { name: `arg${params().length + 1}`, type: 'mixed', value: '' }])
}

function updateParam(index: number, patch: Partial<{ name: string } & ToolParameterValue>) {
  const next = params()
  const target = next[index]
  if (!target) return
  next[index] = { ...target, ...patch }
  writeParams(next)
}

/** 从工具选项中解析 provider_name 和 tool_name（格式：provider::tool） */
function selectTool(value: string) {
  const [providerName, toolName] = value.split('::')
  commit({
    provider_name: providerName ?? value,
    provider_id: providerName ?? value,
    tool_name: toolName ?? '',
    tool_label: toolName ?? '',
  })
}

/** 当前工具的合并 key，用于 ElSelect 回显 */
function currentToolValue() {
  const p = data.value?.provider_name ?? ''
  const t = data.value?.tool_name ?? ''
  return p && t ? `${p}::${t}` : ''
}
</script>

<template>
  <PanelShell>
    <div class="tool-panel">
      <!-- 宿主注入了 listTools → 统一下拉选工具；否则分字段文本输入 -->
      <template v-if="hasTools">
        <ElFormItem label="工具">
          <ElSelect
            :model-value="currentToolValue()"
            :loading="toolsLoading"
            filterable
            allow-create
            placeholder="选择工具"
            @update:model-value="selectTool($event)"
          >
            <ElOption
              v-for="opt in toolOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
      </template>
      <template v-else>
        <ElFormItem label="Provider">
          <ElInput
            :model-value="data?.provider_name ?? ''"
            @update:model-value="
              commit({
                provider_name: $event,
                provider_id: $event,
              })
            "
          />
        </ElFormItem>
        <ElFormItem label="工具名">
          <ElInput
            :model-value="data?.tool_name ?? ''"
            @update:model-value="
              commit({
                tool_name: $event,
                tool_label: $event,
              })
            "
          />
        </ElFormItem>
      </template>

      <ElFormItem label="插件标识">
        <ElInput
          :model-value="data?.plugin_unique_identifier ?? ''"
          @update:model-value="commit({ plugin_unique_identifier: $event })"
        />
      </ElFormItem>
      <FieldIssue field="tool_name" />

      <PanelField title="参数">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="tool-panel__add"
            aria-label="添加参数"
            @click="addParam"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
        <div v-for="(item, index) in params()" :key="index" class="tool-panel__card">
          <ElInput
            :model-value="item.name"
            placeholder="参数名"
            @update:model-value="updateParam(index, { name: $event })"
          />
          <ElInput
            :model-value="
              typeof item.value === 'string' || typeof item.value === 'number'
                ? String(item.value)
                : ''
            "
            placeholder="值或变量"
            @update:model-value="updateParam(index, { value: $event })"
          />
          <ElButton
            native-type="button"
            text
            type="danger"
            class="tool-panel__danger"
            @click="writeParams(params().filter((_, i) => i !== index))"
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

.tool-panel {
  @include fields.fields;
}
</style>
