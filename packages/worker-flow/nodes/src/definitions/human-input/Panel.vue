<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElFormItem, ElInput } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { PanelInputVarList, PanelInputVarDialog } from '@mg/worker-flow-nodes/ui/_base/variable'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/controls'
import { BlockEnum, InputVarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'

const { data, commit, list, host } = usePanelCommit(BlockEnum.HumanInput)
const disabled = computed(() => host.disabled?.value ?? false)
const editing = ref<number | 'add' | null>(null)

const inputs = list('inputs', () => ({
  variable: '',
  label: '',
  type: InputVarType.paragraph,
  required: true,
}))
const actions = list('user_actions', () => ({
  id: `action_${(data.value?.user_actions?.length ?? 0) + 1}`,
  title: '操作',
  button_type: 'primary',
}))

function onConfirm(item: InputVar, target: number | 'add') {
  if (target === 'add') inputs.add(item)
  else inputs.replace(target, item)
}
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
      <PanelField title="表单字段">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="human-input-panel__add"
            aria-label="添加字段"
            :disabled="disabled"
            @click="editing = 'add'"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
        <PanelInputVarList
          :model-value="inputs.items"
          :readonly="disabled"
          @update:model-value="inputs.set"
          @edit="editing = $event"
        />
        <FieldIssue field="inputs" />
      </PanelField>
      <PanelField title="操作按钮">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="human-input-panel__add"
            aria-label="添加操作"
            :disabled="disabled"
            @click="actions.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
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
      </PanelField>
      <ElFormItem label="超时（小时）">
        <ElInput
          type="number"
          :model-value="String(data?.timeout ?? 24)"
          @update:model-value="commit({ timeout: Number($event) || 24, timeout_unit: 'hour' })"
        />
      </ElFormItem>
    </div>
    <PanelInputVarDialog v-model="editing" :items="inputs.items" @confirm="onConfirm" />
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-nodes/ui/_base/panel/fields.scss' as fields;

.human-input-panel {
  @include fields.fields;
}
</style>
