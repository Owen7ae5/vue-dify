<script setup lang="ts">
import { ElButton } from 'element-plus'
import InputVarsField from '@mg/worker-flow-forms/fields/components/InputVarsField.vue'
import { useGraphActions } from '@mg/worker-flow-nodes/ui/surface/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'

const { data, host } = usePanelCommit(BlockEnum.StartPlaceholder)
const actions = useGraphActions()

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
  <div class="start-placeholder-panel">
    <InputVarsField />
    <ElButton type="primary" native-type="button" @click="promote">完成并升级为开始节点</ElButton>
  </div>
</template>

<style scoped>
.start-placeholder-panel {
  display: grid;
  gap: 12px;
}
</style>
