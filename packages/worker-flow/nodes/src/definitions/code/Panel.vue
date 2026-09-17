<script setup lang="ts">
import { ElButton, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const { data, commit, list } = usePanelCommit(BlockEnum.Code)
const vars = list('variables', () => ({
  variable: `arg${(data.value?.variables?.length ?? 0) + 1}`,
  value_selector: [],
}))
</script>

<template>
  <PanelShell>
    <div class="code-panel">
      <ElFormItem label="语言">
        <ElSelect
          :model-value="data?.code_language"
          @update:model-value="commit({ code_language: $event as 'python3' | 'javascript' })"
        >
          <ElOption label="Python3" value="python3" />
          <ElOption label="JavaScript" value="javascript" />
        </ElSelect>
      </ElFormItem>

      <div class="code-panel__row">
        <h3>输入变量</h3>
        <ElButton native-type="button" text class="code-panel__link" @click="vars.add()">
          添加
        </ElButton>
      </div>
      <div v-for="(item, index) in vars.items" :key="index" class="code-panel__card">
        <ElInput
          :model-value="item.variable"
          @update:model-value="vars.update(index, { variable: $event })"
        />
        <VarSelect
          :model-value="item.value_selector"
          @update:model-value="vars.update(index, { value_selector: $event })"
        />
        <ElButton
          native-type="button"
          text
          type="danger"
          class="code-panel__danger"
          @click="vars.remove(index)"
        >
          删除
        </ElButton>
      </div>

      <h3>代码</h3>
      <ElFormItem>
        <ElInput
          type="textarea"
          :model-value="data?.code ?? ''"
          :rows="10"
          class="code-panel__mono"
          @update:model-value="commit({ code: $event })"
        />
      </ElFormItem>
      <FieldIssue field="code" />
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.code-panel {
  @include fields.fields;
}

.code-panel__mono {
  :deep(.el-textarea__inner) {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
}
</style>
