<script setup lang="ts">
import { ElButton, ElCheckbox, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import { BlockEnum, InputVarType } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'

const { data, commit, list } = usePanelCommit(BlockEnum.HumanInput)
const inputs = list('inputs', () => ({
  variable: `input_${(data.value?.inputs?.length ?? 0) + 1}`,
  label: '输入',
  type: InputVarType.paragraph,
  required: true,
}))
const actions = list('user_actions', () => ({
  id: `action_${(data.value?.user_actions?.length ?? 0) + 1}`,
  title: '操作',
  button_type: 'primary',
}))
</script>

<template>
  <PanelShell :gap="12">
    <div class="human-input-panel">
      <ElFormItem label="说明">
        <ElInput
          type="textarea"
          :rows="3"
          :model-value="data?.form_content ?? ''"
          @update:model-value="commit({ form_content: $event })"
        />
      </ElFormItem>
      <div class="human-input-panel__row">
        <h3>表单字段</h3>
        <ElButton native-type="button" text class="human-input-panel__link" @click="inputs.add()">
          添加
        </ElButton>
      </div>
      <FieldIssue field="inputs" />
      <div v-for="(item, index) in inputs.items" :key="index" class="human-input-panel__card">
        <ElInput
          :model-value="item.variable"
          @update:model-value="inputs.update(index, { variable: $event })"
        />
        <ElSelect
          :model-value="item.type"
          @update:model-value="inputs.update(index, { type: $event as typeof item.type })"
        >
          <ElOption label="段落" :value="InputVarType.paragraph" />
          <ElOption label="文本" :value="InputVarType.textInput" />
          <ElOption label="数字" :value="InputVarType.number" />
        </ElSelect>
        <ElCheckbox
          :model-value="item.required"
          @update:model-value="inputs.update(index, { required: Boolean($event) })"
        >
          必填
        </ElCheckbox>
        <ElButton
          native-type="button"
          text
          type="danger"
          class="human-input-panel__danger"
          @click="inputs.remove(index)"
        >
          删除
        </ElButton>
      </div>
      <div class="human-input-panel__row">
        <h3>操作按钮</h3>
        <ElButton native-type="button" text class="human-input-panel__link" @click="actions.add()">
          添加
        </ElButton>
      </div>
      <div v-for="(item, index) in actions.items" :key="item.id" class="human-input-panel__card">
        <ElInput
          :model-value="item.title"
          @update:model-value="actions.update(index, { title: $event })"
        />
        <ElButton
          native-type="button"
          text
          type="danger"
          class="human-input-panel__danger"
          @click="actions.remove(index)"
        >
          删除
        </ElButton>
      </div>
      <ElFormItem label="超时（小时）">
        <ElInput
          type="number"
          :model-value="String(data?.timeout ?? 24)"
          @update:model-value="commit({ timeout: Number($event) || 24, timeout_unit: 'hour' })"
        />
      </ElFormItem>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.human-input-panel {
  @include fields.fields;
}
</style>
