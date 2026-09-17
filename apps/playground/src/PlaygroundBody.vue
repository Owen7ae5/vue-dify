<script setup lang="ts">
import { WorkflowEditor, useWorkflowDsl, useWorkflowEditorMode } from '@mg/worker-flow-editor'
import WorkflowHeader from './chrome/header/WorkflowHeader.vue'
import { WORKFLOW_TEMPLATES } from './lib/workflow-templates'
import { nextTick, onMounted } from 'vue'

const { mode } = useWorkflowEditorMode()
const dsl = useWorkflowDsl()
onMounted(async () => {
  await nextTick()
  const example = WORKFLOW_TEMPLATES.find((item) => item.id === 'example')
  if (example) dsl.importDsl(example.yaml)
})
</script>

<template>
  <div class="playground-app">
    <WorkflowHeader />
    <WorkflowEditor :mode="mode" />
  </div>
</template>

<style lang="scss" scoped>
.playground-app {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
}
</style>
