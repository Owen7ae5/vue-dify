<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen, Braces, MessagesSquare } from '@lucide/vue'
import IssuesPanel from './IssuesPanel.vue'
import AppModeToggle from './AppModeToggle.vue'
import EditorModeToggle from './EditorModeToggle.vue'
import HeaderActions from './HeaderActions.vue'
import HotkeyHelp from './HotkeyHelp.vue'
import ThemeToggle from './ThemeToggle.vue'
import ToolbarButton from './ToolbarButton.vue'
import { useWorkflowMeta, useWorkflowVariables, useWorkflowStore } from '@mg/worker-flow-editor'

const {
  open: variablesOpen,
  mode: variablesMode,
  openMode,
  conversationEnabled,
} = useWorkflowVariables()
const { appName, setAppName } = useWorkflowMeta()
const workflow = useWorkflowStore()

const nodeCount = computed(() => workflow.nodes.length)
</script>

<template>
  <header class="workflow-header">
    <div class="workflow-header__brand">
      <span class="workflow-header__mark" aria-hidden="true" />
      <strong class="workflow-header__title">Dify Workflow</strong>
      <ElInput
        class="workflow-header__app-name"
        :model-value="appName"
        @update:model-value="setAppName"
      />
    </div>

    <AppModeToggle />
    <EditorModeToggle />

    <div class="workflow-header__end">
      <div class="workflow-header__node-count">
        <span class="workflow-header__node-count-label">节点数</span>
        <span class="workflow-header__node-count-value">{{ nodeCount }}</span>
      </div>
      <IssuesPanel />
      <ElTooltip content="环境变量" placement="bottom" :show-after="180">
        <ToolbarButton
          :active="variablesOpen && variablesMode === 'env'"
          title="环境变量"
          @click="openMode('env')"
        >
          <Braces :size="16" />
        </ToolbarButton>
      </ElTooltip>
      <ElTooltip v-if="conversationEnabled" content="会话变量" placement="bottom" :show-after="180">
        <ToolbarButton
          :active="variablesOpen && variablesMode === 'conversation'"
          title="会话变量"
          @click="openMode('conversation')"
        >
          <MessagesSquare :size="16" />
        </ToolbarButton>
      </ElTooltip>
      <ElTooltip content="系统变量" placement="bottom" :show-after="180">
        <ToolbarButton
          :active="variablesOpen && variablesMode === 'system'"
          title="系统变量"
          @click="openMode('system')"
        >
          <BookOpen :size="16" />
        </ToolbarButton>
      </ElTooltip>
      <ThemeToggle />
      <HotkeyHelp />
      <ElDivider direction="vertical" class="workflow-header__split" />
      <HeaderActions />
    </div>
  </header>
</template>

<style lang="scss" scoped>
.workflow-header {
  display: flex;
  align-items: center;
  gap: 16px;
  height: var(--wf-header-height);
  padding: 0 16px;
  border-bottom: 1px solid var(--el-border-color);
  background: var(--el-bg-color);

  &__brand {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 10px;
  }

  &__mark {
    width: 22px;
    height: 22px;
    border-radius: 7px;
    background: linear-gradient(
      to bottom right,
      var(--el-color-primary),
      color-mix(in oklch, var(--el-color-primary) 70%, white)
    );
    box-shadow: 0 4px 10px var(--el-color-primary-light-9);
  }

  &__title {
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__app-name {
    width: 180px;
  }

  &__end {
    display: flex;
    margin-left: auto;
    align-items: center;
    gap: 8px;
  }

  &__split {
    height: 18px;
    margin: 0 4px;
  }

  &__node-count {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    border-radius: 4px;
    background: var(--el-fill-color-light);
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  &__node-count-label {
    color: var(--el-text-color-secondary);
  }

  &__node-count-value {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
}
</style>
