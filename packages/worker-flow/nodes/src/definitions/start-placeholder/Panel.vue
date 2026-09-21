<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import { PanelInputVarList, PanelInputVarDialog } from '@mg/worker-flow-nodes/ui/_base/variable'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/controls'
import { useGraphActions } from '@mg/worker-flow-nodes/ui/surface/index'
import { BlockEnum, InputVarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'

const { data, list, host } = usePanelCommit(BlockEnum.StartPlaceholder)
const actions = useGraphActions()
const disabled = computed(() => host.disabled?.value ?? false)
const editing = ref<number | 'add' | null>(null)

const variables = list('variables', () => ({
  variable: '',
  label: '',
  type: InputVarType.paragraph,
  required: true,
}))

function onConfirm(item: InputVar, target: number | 'add') {
  if (target === 'add') variables.add(item)
  else variables.replace(target, item)
}

function promote() {
  const id = host.nodeId.value
  if (!id) return
  actions.promoteNode(id, BlockEnum.Start, {
    title: data.value?.title ?? '开始',
    desc: data.value?.desc ?? '',
    variables: data.value?.variables ?? [],
  })
}
</script>

<template>
  <PanelShell :gap="12">
    <PanelField title="输入变量">
      <template #operations>
        <ElButton
          native-type="button"
          text
          size="small"
          class="start-placeholder-panel__add"
          aria-label="添加变量"
          :disabled="disabled"
          @click="editing = 'add'"
        >
          <Plus :size="16" />
        </ElButton>
      </template>
      <PanelInputVarList
        :model-value="variables.items"
        :readonly="disabled"
        @update:model-value="variables.set"
        @edit="editing = $event"
      />
      <FieldIssue field="variables" />
    </PanelField>

    <ElButton type="primary" native-type="button" @click="promote">完成并升级为开始节点</ElButton>
    <PanelInputVarDialog v-model="editing" :items="variables.items" @confirm="onConfirm" />
  </PanelShell>
</template>

<style scoped>
.start-placeholder-panel__add {
  --el-button-text-color: var(--el-text-color-secondary);
  --el-button-hover-text-color: var(--el-text-color-regular);
  --el-button-hover-bg-color: var(--el-fill-color);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
}
</style>
