<script setup lang="ts">
import { computed, ref } from 'vue'
import { VarType } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowVariable } from '@mg/worker-flow-core/types/workflow'
import { useWorkflowVariables } from '@mg/worker-flow-editor/composables/useWorkflowVariables'
import VariableEditPopover from '../components/VariableEditPopover.vue'
import VariableListCard from '../components/VariableListCard.vue'
import Tips from './Tips.vue'

defineOptions({ name: 'ConversationVariables' })

const vars = useWorkflowVariables()
const list = computed(() => vars.conversationVariables.value)
const editing = ref<WorkflowVariable | null>(null)
const tipOpen = ref(true)

const types = [
  { value: VarType.string, label: 'string' },
  { value: VarType.number, label: 'number' },
  { value: VarType.object, label: 'object' },
]

function summary(item: WorkflowVariable) {
  return item.description || item.value || ''
}

function save(next: WorkflowVariable) {
  const nextList = [...vars.conversationVariables.value]
  const index = nextList.findIndex((item) => item.id === next.id)
  if (index >= 0) nextList[index] = next
  else nextList.unshift(next)
  vars.setConversationVariables(nextList)
  editing.value = null
}

function remove(id: string) {
  vars.setConversationVariables(vars.conversationVariables.value.filter((item) => item.id !== id))
}
</script>

<template>
  <div class="conversation-variables" data-conversation-variables-pane>
    <Tips :open="tipOpen" @close="tipOpen = false" />
    <VariableEditPopover
      add-label="添加变量"
      :types="types"
      :editing="editing"
      @save="save"
      @close="editing = null"
    />
    <div class="conversation-variables__list">
      <VariableListCard
        v-for="item in list"
        :key="item.id"
        :name="item.name"
        :type-label="String(item.value_type)"
        :summary="summary(item)"
        @edit="editing = item"
        @remove="remove(item.id)"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.conversation-variables {
  display: grid;
  align-content: start;
  gap: 12px;
  min-height: 0;
  overflow: auto;
  padding: 16px;

  &__list {
    display: grid;
    gap: 8px;
  }
}
</style>
