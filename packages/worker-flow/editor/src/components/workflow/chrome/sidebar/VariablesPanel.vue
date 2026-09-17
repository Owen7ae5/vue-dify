<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElTooltip } from 'element-plus'
import { useWorkflowVariables } from '@mg/worker-flow-editor/composables/useWorkflowVariables'
import { EnvVariables, ConversationVariables, SystemVariables } from './variables'

const vars = useWorkflowVariables()

const activeMode = computed(() => {
  if (vars.mode.value === 'conversation' && !vars.conversationEnabled.value) return 'env'
  return vars.mode.value
})

const title = computed(() => {
  if (activeMode.value === 'conversation') return '会话变量'
  if (activeMode.value === 'system') return '系统变量'
  return '环境变量'
})

function close() {
  vars.setOpen(false)
}
</script>

<template>
  <aside class="variables-panel" data-variables-panel :data-variables-mode="activeMode">
    <header class="variables-panel__header">
      <strong>{{ title }}</strong>
      <ElTooltip content="关闭" placement="left" :show-after="180">
        <ElButton
          native-type="button"
          text
          circle
          size="small"
          class="variables-panel__close"
          aria-label="关闭"
          @click="close"
        >
          ×
        </ElButton>
      </ElTooltip>
    </header>
    <EnvVariables v-if="activeMode === 'env'" />
    <ConversationVariables v-else-if="activeMode === 'conversation'" />
    <SystemVariables v-else />
  </aside>
</template>

<style lang="scss" scoped>
.variables-panel {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: 100%;
  min-width: 0;
  background: var(--el-bg-color);

  &__header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding: 14px 16px;
    border-bottom: 1px solid var(--el-border-color);
  }

  &__close {
    width: 28px;
    height: 28px;
    min-height: 0;
    margin: 0;
    border: 0;
    border-radius: 8px;
    background: transparent;
    font-size: 20px;
    font-weight: 400;
    color: var(--el-text-color-secondary);
  }
}
</style>
