<script setup lang="ts">
import { computed, ref } from 'vue'
import { VarType } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowVariable } from '@mg/worker-flow-core/types/workflow'
import { useWorkflowVariables } from '@mg/worker-flow-editor/composables/useWorkflowVariables'
import VariableEditPopover from '../components/VariableEditPopover.vue'
import VariableListCard from '../components/VariableListCard.vue'

defineOptions({ name: 'EnvVariables' })

const vars = useWorkflowVariables()
const list = computed(() => vars.environmentVariables.value)
const editing = ref<WorkflowVariable | null>(null)

const types = [
  { value: VarType.string, label: 'string' },
  { value: VarType.number, label: 'number' },
  { value: VarType.secret, label: 'secret' },
]

function summary(item: WorkflowVariable) {
  if (item.value_type === VarType.secret) return item.value ? '••••••••' : ''
  return item.value || item.description || ''
}

function typeLabel(item: WorkflowVariable) {
  return String(item.value_type)
}

function save(next: WorkflowVariable) {
  const nextList = [...vars.environmentVariables.value]
  const index = nextList.findIndex((item) => item.id === next.id)
  if (index >= 0) nextList[index] = next
  else nextList.unshift(next)
  vars.setEnvironmentVariables(nextList)
  editing.value = null
}

function remove(id: string) {
  vars.setEnvironmentVariables(vars.environmentVariables.value.filter((item) => item.id !== id))
}
</script>

<template>
  <div class="env-variables" data-env-variables-pane>
    <p class="env-variables__desc">
      环境变量可用于存储敏感信息，如 API 密钥；保存在工作流中，可在任意节点引用 env / 变量名。
    </p>
    <VariableEditPopover
      add-label="添加环境变量"
      :types="types"
      :editing="editing"
      @save="save"
      @close="editing = null"
    />
    <div class="env-variables__list">
      <VariableListCard
        v-for="item in list"
        :key="item.id"
        :name="item.name"
        :type-label="typeLabel(item)"
        :summary="summary(item)"
        @edit="editing = item"
        @remove="remove(item.id)"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.env-variables {
  display: grid;
  align-content: start;
  gap: 12px;
  min-height: 0;
  overflow: auto;
  padding: 16px;

  &__desc {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }

  &__list {
    display: grid;
    gap: 8px;
  }
}
</style>
