<script setup lang="ts">
import { ElButton, ElInput, ElOption, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarSelect } from '@mg/worker-flow-nodes/ui/_base/fields'
import { COMPARISON_OPERATORS } from '@mg/worker-flow-core/constants/workflow'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type { IfElseCondition } from '@mg/worker-flow-core/types/workflow'
import { createNodeId } from '@mg/worker-flow-core/utils/id'

const { list } = usePanelCommit(BlockEnum.IfElse)
const cases = list('cases', () => ({
  case_id: `case_${createNodeId()}`,
  logical_operator: 'and' as const,
  conditions: [],
}))

function addCondition(index: number) {
  const current = cases.items[index]
  if (!current) return
  cases.update(index, {
    conditions: [
      ...current.conditions,
      {
        id: createNodeId(),
        variable_selector: [],
        comparison_operator: 'is',
        value: '',
        varType: VarType.string,
      },
    ],
  })
}

function updateCondition(caseIndex: number, condIndex: number, patch: Partial<IfElseCondition>) {
  const current = cases.items[caseIndex]
  const cond = current?.conditions[condIndex]
  if (!current || !cond) return
  const next = [...current.conditions]
  next[condIndex] = { ...cond, ...patch }
  cases.update(caseIndex, { conditions: next })
}

function removeCondition(caseIndex: number, condIndex: number) {
  const current = cases.items[caseIndex]
  if (!current) return
  cases.update(caseIndex, {
    conditions: current.conditions.filter((_, i) => i !== condIndex),
  })
}
</script>

<template>
  <PanelShell>
    <div class="if-else-panel">
      <PanelField title="条件分支">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="if-else-panel__add"
            aria-label="添加 ELIF"
            @click="cases.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>

        <div v-for="(item, index) in cases.items" :key="item.case_id" class="if-else-panel__card">
          <div class="if-else-panel__row">
            <strong>{{ index === 0 ? 'IF' : `ELIF ${index}` }}</strong>
            <ElButton
              v-if="index > 0"
              native-type="button"
              text
              type="danger"
              class="if-else-panel__danger"
              @click="cases.remove(index)"
            >
              删除
            </ElButton>
          </div>
          <div
            v-for="(cond, condIndex) in item.conditions"
            :key="cond.id"
            class="if-else-panel__cond"
          >
            <VarSelect
              :model-value="cond.variable_selector"
              @update:model-value="updateCondition(index, condIndex, { variable_selector: $event })"
            />
            <ElSelect
              :model-value="cond.varType ?? VarType.string"
              @update:model-value="
                updateCondition(index, condIndex, { varType: $event as VarType })
              "
            >
              <ElOption label="string" :value="VarType.string" />
              <ElOption label="number" :value="VarType.number" />
              <ElOption label="boolean" :value="VarType.boolean" />
              <ElOption label="array" :value="VarType.array" />
            </ElSelect>
            <ElSelect
              :model-value="cond.comparison_operator"
              @update:model-value="
                updateCondition(index, condIndex, { comparison_operator: $event })
              "
            >
              <ElOption v-for="op in COMPARISON_OPERATORS" :key="op" :label="op" :value="op" />
            </ElSelect>
            <ElInput
              :model-value="cond.value == null ? '' : String(cond.value)"
              placeholder="比较值"
              @update:model-value="updateCondition(index, condIndex, { value: $event })"
            />
            <ElButton
              native-type="button"
              text
              type="danger"
              class="if-else-panel__danger"
              @click="removeCondition(index, condIndex)"
            >
              删除条件
            </ElButton>
          </div>
          <ElButton
            native-type="button"
            text
            class="if-else-panel__link"
            @click="addCondition(index)"
          >
            添加条件
          </ElButton>
        </div>
        <p class="if-else-panel__hint">ELSE 分支会自动出现在节点右侧。</p>
        <FieldIssue field="cases" />
      </PanelField>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-nodes/ui/_base/panel/fields.scss' as fields;

.if-else-panel {
  @include fields.fields;
}
</style>
