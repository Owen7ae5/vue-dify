<script setup lang="ts">
import { ElButton, ElFormItem, ElInput } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { FieldIssue, VarSelect } from '@mg/worker-flow-nodes/ui/_base/fields'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { createNodeId } from '@mg/worker-flow-core/utils/id'

const { data, commit, list } = usePanelCommit(BlockEnum.QuestionClassifier)
const classes = list('classes', () => ({
  id: `class_${createNodeId()}`,
  name: `类别 ${(data.value?.classes?.length ?? 0) + 1}`,
}))
</script>

<template>
  <PanelShell>
    <div class="question-classifier-panel">
      <PanelField title="分类输入">
        <VarSelect
          :model-value="data?.query_variable_selector"
          @update:model-value="commit({ query_variable_selector: $event })"
        />
        <FieldIssue field="query_variable_selector" />
        <FieldIssue field="model" />
        <ElFormItem label="指令">
          <ElInput
            type="textarea"
            :model-value="data?.instruction ?? ''"
            :rows="4"
            @update:model-value="commit({ instruction: $event })"
          />
        </ElFormItem>
      </PanelField>
      <PanelField title="分类">
        <template #operations>
          <ElButton
            native-type="button"
            text
            size="small"
            class="question-classifier-panel__add"
            aria-label="添加分类"
            @click="classes.add()"
          >
            <Plus :size="16" />
          </ElButton>
        </template>
        <div
          v-for="(item, index) in classes.items"
          :key="item.id"
          class="question-classifier-panel__card"
        >
          <ElInput
            :model-value="item.name"
            @update:model-value="classes.update(index, { name: $event })"
          />
          <ElButton
            v-if="classes.items.length > 1"
            native-type="button"
            text
            type="danger"
            class="question-classifier-panel__danger"
            @click="classes.remove(index)"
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

.question-classifier-panel {
  @include fields.fields;
}
</style>
