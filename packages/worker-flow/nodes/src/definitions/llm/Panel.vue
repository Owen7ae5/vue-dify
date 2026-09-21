<script setup lang="ts">
import { computed } from 'vue'
import { ElCheckbox, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarPicker } from '@mg/worker-flow-nodes/ui/_base/controls'
import { useHostOptions } from '@mg/worker-flow-nodes/ui/composables/useHostOptions'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'
import { useWorkflowOptionHost } from '@mg/worker-flow-nodes/core/host'
import { BlockEnum, PromptRole } from '@mg/worker-flow-core/types/workflow'
import type { PromptItem } from '@mg/worker-flow-core/types/workflow'

const { data, commit } = usePanelCommit(BlockEnum.LLM)
const host = useWorkflowOptionHost()

const {
  options: providerOptions,
  loading: providersLoading,
  hasLoader: hasProviders,
} = useHostOptions(host.listProviders)

// 模型列表跟随 provider 变化重新加载
const modelLoader = computed(() => {
  const loader = host.listModels
  if (!loader) return undefined
  const provider = data.value?.model?.provider
  return () => loader(provider || undefined)
})
const {
  options: modelOptions,
  loading: modelsLoading,
  hasLoader: hasModels,
} = useHostOptions(modelLoader)

const prompts = computed<PromptItem[]>(() => {
  const template = data.value?.prompt_template
  if (Array.isArray(template)) return template
  if (template) return [template]
  return [{ role: PromptRole.system, text: '' }]
})

/** model 是整体提交的，改一个字段也要带齐其余字段，否则会把它们擦成默认值 */
function patchModel(field: 'provider' | 'name', value: string) {
  const model = data.value?.model
  commit({
    model: {
      provider: model?.provider ?? '',
      name: model?.name ?? '',
      mode: model?.mode ?? 'chat',
      completion_params: model?.completion_params ?? { temperature: 0.7 },
      [field]: value,
    },
  })
}

function patchPrompt(text: string) {
  const next = [...prompts.value]
  next[0] = { role: next[0]?.role ?? PromptRole.system, text }
  commit({ prompt_template: next })
}
</script>

<template>
  <PanelShell :gap="10">
    <div class="llm-panel">
      <PanelField title="模型">
        <ElFormItem label="Provider">
          <!-- 宿主注入了 listProviders → 下拉；否则退化为文本输入 -->
          <ElSelect
            v-if="hasProviders"
            :model-value="data?.model?.provider ?? ''"
            :loading="providersLoading"
            filterable
            allow-create
            placeholder="选择或输入 provider"
            @update:model-value="patchModel('provider', $event)"
          >
            <ElOption
              v-for="opt in providerOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
          <ElInput
            v-else
            :model-value="data?.model?.provider ?? ''"
            placeholder="openai / azure_openai"
            @update:model-value="patchModel('provider', $event)"
          />
        </ElFormItem>
        <ElFormItem label="模型名">
          <!-- 宿主注入了 listModels → 下拉；否则退化为文本输入 -->
          <ElSelect
            v-if="hasModels"
            :model-value="data?.model?.name ?? ''"
            :loading="modelsLoading"
            filterable
            allow-create
            placeholder="选择或输入模型名"
            @update:model-value="patchModel('name', $event)"
          >
            <ElOption
              v-for="opt in modelOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
          <ElInput
            v-else
            :model-value="data?.model?.name ?? ''"
            placeholder="gpt-4o-mini"
            @update:model-value="patchModel('name', $event)"
          />
        </ElFormItem>
        <FieldIssue field="model" />
      </PanelField>

      <PanelField title="提示词">
        <p class="llm-panel__hint">
          使用 <code v-pre>{{#节点ID.变量#}}</code> 引用上游变量
        </p>
        <VarPicker @pick="patchPrompt(`${prompts[0]?.text ?? ''}${$event}`)" />
        <ElFormItem>
          <ElInput
            type="textarea"
            :model-value="prompts[0]?.text ?? ''"
            :rows="8"
            placeholder="你是一个助手..."
            @update:model-value="patchPrompt"
          />
        </ElFormItem>
        <ElFormItem>
          <ElCheckbox
            :model-value="data?.memory?.window?.enabled ?? false"
            @update:model-value="
              commit({
                memory: {
                  window: { enabled: Boolean($event), size: data?.memory?.window?.size ?? 10 },
                  query_prompt_template: data?.memory?.query_prompt_template ?? '',
                },
              })
            "
          >
            启用记忆窗口
          </ElCheckbox>
        </ElFormItem>
        <ElFormItem>
          <ElCheckbox
            :model-value="data?.structured_output_enabled ?? false"
            @update:model-value="commit({ structured_output_enabled: Boolean($event) })"
          >
            结构化输出
          </ElCheckbox>
        </ElFormItem>
        <ElFormItem label="推理格式">
          <ElSelect
            :model-value="data?.reasoning_format ?? 'separated'"
            @update:model-value="commit({ reasoning_format: $event as 'tagged' | 'separated' })"
          >
            <ElOption label="分离" value="separated" />
            <ElOption label="标记" value="tagged" />
          </ElSelect>
        </ElFormItem>
      </PanelField>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-nodes/ui/_base/panel/fields.scss' as fields;

.llm-panel {
  @include fields.fields;
}
</style>
