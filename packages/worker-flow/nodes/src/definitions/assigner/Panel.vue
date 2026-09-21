<script setup lang="ts">
import { ElButton, ElInput, ElOption, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarSelect } from '@mg/worker-flow-nodes/ui/_base/fields'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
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
      <PanelField title="赋值">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="assigner-panel__add"
            aria-label="添加赋值"
            @click="items.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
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
      </PanelField>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-nodes/ui/_base/panel/fields.scss' as fields;

.assigner-panel {
  @include fields.fields;
}
</style>
