<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElCheckbox, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from './FieldIssue.vue'
import { BlockEnum, InputVarType } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '../../host/usePanelCommit'

// Start 与 StartPlaceholder 共用 StartFields。HumanInput 已改用独立 inputs 面板。
const { data, list, host } = usePanelCommit(BlockEnum.Start, BlockEnum.StartPlaceholder)
const disabled = computed(() => host.disabled?.value ?? false)

const types = [
  { value: InputVarType.paragraph, label: '段落' },
  { value: InputVarType.textInput, label: '文本' },
  { value: InputVarType.number, label: '数字' },
  { value: InputVarType.select, label: '下拉选项' },
  { value: InputVarType.url, label: 'URL' },
  { value: InputVarType.singleFile, label: '文件' },
  { value: InputVarType.multiFiles, label: '文件列表' },
  { value: InputVarType.jsonObject, label: 'JSON 对象' },
  { value: InputVarType.checkbox, label: '复选框' },
]

const variables = list('variables', () => ({
  variable: `input_${(data.value?.variables?.length ?? 0) + 1}`,
  label: '输入',
  type: InputVarType.paragraph,
  required: true,
}))
</script>

<template>
  <PanelShell :gap="12">
    <div class="input-vars-field">
      <div class="input-vars-field__row">
        <h3>输入变量</h3>
        <ElButton
          native-type="button"
          text
          :disabled="disabled"
          class="input-vars-field__link"
          @click="variables.add()"
        >
          添加
        </ElButton>
      </div>
      <FieldIssue field="variables" />

      <div v-for="(item, index) in variables.items" :key="index" class="input-vars-field__card">
        <ElFormItem label="变量名">
          <ElInput
            :model-value="item.variable"
            @update:model-value="variables.update(index, { variable: $event })"
          />
        </ElFormItem>
        <ElFormItem label="类型">
          <ElSelect
            :model-value="item.type"
            @update:model-value="variables.update(index, { type: $event as typeof item.type })"
          >
            <ElOption
              v-for="option in types"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElCheckbox
            :model-value="item.required"
            @update:model-value="variables.update(index, { required: Boolean($event) })"
          >
            必填
          </ElCheckbox>
        </ElFormItem>
        <ElButton
          native-type="button"
          text
          type="danger"
          :disabled="disabled"
          class="input-vars-field__danger"
          @click="variables.remove(index)"
        >
          删除
        </ElButton>
      </div>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '../../panel-fields.scss' as fields;

.input-vars-field {
  @include fields.fields;
}
</style>
