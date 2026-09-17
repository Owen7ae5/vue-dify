<script setup lang="ts">
import { ElButton, ElInput, ElOption, ElSelect } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import { BlockEnum, WriteMode } from '@mg/worker-flow-core/types/workflow'
import type { AssignerItem } from '@mg/worker-flow-core/types/workflow'

const { list } = usePanelCommit(BlockEnum.Assigner)
const items = list('items', (): AssignerItem => ({
  variable_selector: [],
  input_type: 'constant',
  operation: WriteMode.overwrite,
  value: '',
}))
</script>

<template>
  <PanelShell>
    <div class="assigner-panel">
      <div class="assigner-panel__row">
        <h3>赋值</h3>
        <ElButton native-type="button" text class="assigner-panel__link" @click="items.add()">
          添加
        </ElButton>
      </div>
      <FieldIssue field="items" />
      <div v-for="(item, index) in items.items" :key="index" class="assigner-panel__card">
        <VarSelect
          :model-value="item.variable_selector"
          @update:model-value="items.update(index, { variable_selector: $event })"
        />
        <ElSelect
          :model-value="item.input_type ?? 'constant'"
          @update:model-value="
            items.update(index, { input_type: $event as AssignerItem['input_type'] })
          "
        >
          <ElOption label="常量" value="constant" />
          <ElOption label="变量" value="variable" />
        </ElSelect>
        <ElSelect
          :model-value="item.operation"
          @update:model-value="
            items.update(index, { operation: $event as AssignerItem['operation'] })
          "
        >
          <ElOption label="覆盖" :value="WriteMode.overwrite" />
          <ElOption label="清空" :value="WriteMode.clear" />
          <ElOption label="追加" :value="WriteMode.append" />
          <ElOption label="扩展" :value="WriteMode.extend" />
          <ElOption label="设置" :value="WriteMode.set" />
          <ElOption label="加" :value="WriteMode.increment" />
          <ElOption label="减" :value="WriteMode.decrement" />
          <ElOption label="乘" :value="WriteMode.multiply" />
          <ElOption label="除" :value="WriteMode.divide" />
          <ElOption label="删首" :value="WriteMode.removeFirst" />
          <ElOption label="删尾" :value="WriteMode.removeLast" />
        </ElSelect>
        <ElInput
          :model-value="
            typeof item.value === 'string' || typeof item.value === 'number'
              ? String(item.value)
              : ''
          "
          placeholder="值或模板"
          @update:model-value="items.update(index, { value: $event })"
        />
        <ElButton
          native-type="button"
          text
          type="danger"
          class="assigner-panel__danger"
          @click="items.remove(index)"
        >
          删除
        </ElButton>
      </div>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.assigner-panel {
  @include fields.fields;
}
</style>
