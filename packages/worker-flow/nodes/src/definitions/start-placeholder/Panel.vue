<script setup lang="ts">
import { ElButton } from 'element-plus'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import VarList from '../../ui/panels/start/VarList.vue'
import { useGraphActions } from '@mg/worker-flow-nodes/ui/surface/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'

const { data, host } = usePanelCommit(BlockEnum.StartPlaceholder)
const actions = useGraphActions()
const disabled = host.disabled?.value ?? false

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
    <div class="start-placeholder-panel">
      <VarList />
      <ElButton type="primary" native-type="button" :disabled="disabled" @click="promote">
        完成并升级为开始节点
      </ElButton>
    </div>
  </PanelShell>
</template>

<style lang="scss" scoped>
.start-placeholder-panel {
  display: grid;
  gap: 12px;
}
</style>
