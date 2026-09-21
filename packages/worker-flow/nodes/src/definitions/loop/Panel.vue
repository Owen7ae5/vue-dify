<script setup lang="ts">
import { ElButton, ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarSelect } from '@mg/worker-flow-nodes/ui/_base/fields'
import { COMPARISON_OPERATORS } from '@mg/worker-flow-core/constants/workflow'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { BlockEnum, ErrorHandleMode } from '@mg/worker-flow-core/types/workflow'
import type { IfElseCondition } from '@mg/worker-flow-core/types/workflow'
import { createNodeId } from '@mg/worker-flow-core/utils/id'

const { data, commit, list } = usePanelCommit(BlockEnum.Loop)
const conditions = list('break_conditions', () => ({
  id: createNodeId(),
  variable_selector: [],
  comparison_operator: 'is',
  value: '',
}))

function updateCondition(index: number, patch: Partial<IfElseCondition>) {
  conditions.update(index, patch)
}

function setCount(raw: string) {
  const next = Number(raw)
  commit({ loop_count: Number.isInteger(next) && next >= 1 ? next : 0 })
}
</script>

<template>
  <PanelShell>
    <div class="loop-panel">
      <PanelField title="最大次数">
        <p>无论退出条件是否满足，循环最多执行这么多次。</p>
        <ElFormItem label="循环次数">
          <ElInput
            type="number"
            :min="1"
            :step="1"
            :model-value="data?.loop_count == null ? '' : String(data.loop_count)"
            @update:model-value="setCount"
          />
        </ElFormItem>
        <FieldIssue field="loop_count" />
      </PanelField>

      <PanelField title="退出条件">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="loop-panel__add"
            aria-label="添加条件"
            @click="conditions.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
        <p>条件全部为空时只按次数循环。多个条件按下方逻辑组合。</p>
        <ElFormItem v-if="conditions.items.length > 1" label="条件关系">
          <ElSelect
            :model-value="data?.logical_operator ?? 'and'"
            @update:model-value="commit({ logical_operator: $event as 'and' | 'or' })"
          >
            <ElOption label="AND（全部满足）" value="and" />
            <ElOption label="OR（任一满足）" value="or" />
          </ElSelect>
        </ElFormItem>
        <div v-for="(cond, index) in conditions.items" :key="cond.id" class="loop-panel__cond">
          <VarSelect
            :model-value="cond.variable_selector"
            @update:model-value="updateCondition(index, { variable_selector: $event })"
          />
          <ElSelect
            :model-value="cond.comparison_operator"
            @update:model-value="updateCondition(index, { comparison_operator: $event })"
          >
            <ElOption v-for="op in COMPARISON_OPERATORS" :key="op" :label="op" :value="op" />
          </ElSelect>
          <ElInput
            :model-value="cond.value == null ? '' : String(cond.value)"
            placeholder="比较值"
            @update:model-value="updateCondition(index, { value: $event })"
          />
          <ElButton
            native-type="button"
            text
            type="danger"
            class="loop-panel__danger"
            @click="conditions.remove(index)"
          >
            删除条件
          </ElButton>
        </div>
        <FieldIssue field="break_conditions" />
      </PanelField>
      <ElFormItem label="错误处理">
        <ElSelect
          :model-value="data?.error_handle_mode ?? ErrorHandleMode.terminated"
          @update:model-value="commit({ error_handle_mode: $event })"
        >
          <ElOption label="终止" :value="ErrorHandleMode.terminated" />
          <ElOption label="出错继续" :value="ErrorHandleMode.continueOnError" />
          <ElOption label="丢弃异常输出" :value="ErrorHandleMode.removeAbnormalOutput" />
        </ElSelect>
      </ElFormItem>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-nodes/ui/_base/panel/fields.scss' as fields;

.loop-panel {
  @include fields.fields;
}
</style>
