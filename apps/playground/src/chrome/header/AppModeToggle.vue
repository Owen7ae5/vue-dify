<script setup lang="ts">
import ToolbarButton from './ToolbarButton.vue'
import { AppMode, useWorkflowMeta } from '@mg/worker-flow-editor'

const { appMode, setAppMode } = useWorkflowMeta()
</script>

<template>
  <div class="app-mode-toggle" role="group" aria-label="应用模式">
    <ToolbarButton
      :active="appMode === AppMode.Workflow"
      @click="setAppMode(AppMode.Workflow)"
    >
      Workflow
    </ToolbarButton>
    <ToolbarButton
      :active="appMode === AppMode.AdvancedChat"
      @click="setAppMode(AppMode.AdvancedChat)"
    >
      Chatflow
    </ToolbarButton>
  </div>
</template>

<style lang="scss" scoped>
.app-mode-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
