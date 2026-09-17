<script setup lang="ts">
import { ElButton, ElFormItem, ElInput } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import FieldIssue from '@mg/worker-flow-forms/fields/components/FieldIssue.vue'
import VarSelect from '@mg/worker-flow-forms/fields/components/VarSelect.vue'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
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
      <h3>分类输入</h3>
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
      <div class="question-classifier-panel__row">
        <h3>分类</h3>
        <ElButton
          native-type="button"
          text
          class="question-classifier-panel__link"
          @click="classes.add()"
        >
          添加
        </ElButton>
      </div>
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
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
@use '@mg/worker-flow-forms/panel-fields.scss' as fields;

.question-classifier-panel {
  @include fields.fields;
}
</style>
