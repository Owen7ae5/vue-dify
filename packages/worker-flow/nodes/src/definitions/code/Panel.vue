<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElDivider, ElInput } from 'element-plus'
import { Plus } from '@lucide/vue'
import {
  PanelShell,
  PanelField,
  PanelTypeSelector,
  EditorFrame,
} from '@mg/worker-flow-nodes/ui/_base/panel'
import { PanelVarList, PanelOutputVarList } from '@mg/worker-flow-nodes/ui/_base/variable'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/controls'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CodeOutputSchema } from '@mg/worker-flow-core/types/workflow'

const { data, commit, list, host } = usePanelCommit(BlockEnum.Code)

const languages = [
  { value: 'python3', label: 'Python3' },
  { value: 'javascript', label: 'JavaScript' },
]

const disabled = computed(() => host.disabled?.value ?? false)

const vars = list('variables', () => ({
  variable: `arg${(data.value?.variables?.length ?? 0) + 1}`,
  value_selector: [],
}))

const outputs = computed<CodeOutputSchema>(() => data.value?.outputs ?? {})

function addOutput() {
  const current = outputs.value
  let index = Object.keys(current).length + 1
  let key = `result_${index}`
  while (key in current) {
    index += 1
    key = `result_${index}`
  }
  commit({ outputs: { ...current, [key]: { type: 'string' } } })
}
</script>

<template>
  <PanelShell :gap="12">
    <PanelField title="输入变量">
      <template #operations>
        <ElButton
          native-type="button"
          text
          size="small"
          class="code-panel__add"
          aria-label="添加输入变量"
          :disabled="disabled"
          @click="vars.add()"
        >
          <Plus :size="16" />
        </ElButton>
      </template>
      <PanelVarList :model-value="vars.items" :readonly="disabled" @update:model-value="vars.set" />
    </PanelField>

    <ElDivider class="code-panel__split" />

    <PanelField title="代码" required>
      <EditorFrame>
        <template #title>
          <PanelTypeSelector
            :model-value="data?.code_language ?? 'python3'"
            :options="languages"
            :readonly="disabled"
            @update:model-value="commit({ code_language: $event as 'python3' | 'javascript' })"
          />
        </template>
        <ElInput
          type="textarea"
          :model-value="data?.code ?? ''"
          :rows="10"
          :disabled="disabled"
          @update:model-value="commit({ code: $event })"
        />
      </EditorFrame>
      <FieldIssue field="code" />
    </PanelField>

    <ElDivider class="code-panel__split" />

    <PanelField title="输出变量" required>
      <template #operations>
        <ElButton
          native-type="button"
          text
          size="small"
          class="code-panel__add"
          aria-label="添加输出变量"
          :disabled="disabled"
          @click="addOutput"
        >
          <Plus :size="16" />
        </ElButton>
      </template>
      <PanelOutputVarList
        :model-value="outputs"
        :readonly="disabled"
        @update:model-value="commit({ outputs: $event })"
      />
    </PanelField>
  </PanelShell>
</template>

<style lang="scss" scoped>
.code-panel__add {
  --el-button-text-color: var(--el-text-color-secondary);
  --el-button-hover-text-color: var(--el-text-color-regular);
  --el-button-hover-bg-color: var(--el-fill-color);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
}

.code-panel__split {
  height: 0;
  margin: 0;
  border-top-width: 0.5px;
  --el-border-color: var(--el-border-color-light);
}
</style>
