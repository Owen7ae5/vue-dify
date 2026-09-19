<script setup lang="ts">
import { WorkflowEditor, useWorkflowDsl, useWorkflowEditorMode } from '@mg/worker-flow-editor'
// import HostLogPanel from './chrome/HostLogPanel.vue'
import WorkflowHeader from './chrome/header/WorkflowHeader.vue'
import { WORKFLOW_TEMPLATES } from './lib/workflow-templates'
import { nextTick, onMounted } from 'vue'

const { mode } = useWorkflowEditorMode()
const dsl = useWorkflowDsl()

// /** 缺 graph.nodes / edges，走编辑器真实 importYaml 失败路径。 */
// const BROKEN_DSL = `app:
//   name: 坏掉的工作流
//   mode: workflow
// workflow:
//   graph: {}
// `

onMounted(async () => {
  await nextTick()
  const example = WORKFLOW_TEMPLATES.find((item) => item.id === 'example')
  if (example) dsl.importDsl(example.yaml)
  // dsl.importDsl(BROKEN_DSL)
})
</script>

<template>
  <div class="playground-app">
    <WorkflowHeader />
    <WorkflowEditor :mode="mode" />
    <!-- <HostLogPanel /> -->
  </div>
</template>

<style lang="scss" scoped>
.playground-app {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
}
</style>
