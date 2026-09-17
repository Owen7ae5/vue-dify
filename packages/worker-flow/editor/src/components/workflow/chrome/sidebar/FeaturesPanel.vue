<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElTooltip } from 'element-plus'
import { useWorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'

const meta = useWorkflowMetaStore()

const features = computed(() => meta.features)

function close() {
  // 需要添加关闭功能，参考 VariablesPanel 的模式
  // 目前先保留基本结构
}
</script>

<template>
  <aside class="features-panel" data-features-panel>
    <header class="features-panel__header">
      <strong>工作流特性</strong>
      <ElTooltip content="关闭" placement="left" :show-after="180">
        <ElButton
          native-type="button"
          text
          circle
          size="small"
          class="features-panel__close"
          aria-label="关闭"
          @click="close"
        >
          ×
        </ElButton>
      </ElTooltip>
    </header>
    <div class="features-panel__content">
      <p class="features-panel__description">工作流特性配置（开发中）</p>
      <pre class="features-panel__json">{{ JSON.stringify(features, null, 2) }}</pre>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.features-panel {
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

  &__content {
    padding: 16px;
    overflow: auto;
  }

  &__description {
    margin: 0 0 12px 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }

  &__json {
    margin: 0;
    padding: 12px;
    background: var(--el-bg-color-page);
    border: 1px solid var(--el-border-color);
    border-radius: 8px;
    font-size: 12px;
    font-family: monospace;
    white-space: pre-wrap;
    word-break: break-all;
  }
}
</style>
