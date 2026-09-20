<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElTabs, ElTabPane } from 'element-plus'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { usePanelCommit } from '@mg/worker-flow-forms/host/index'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import VarList from '../../ui/panels/start/VarList.vue'

const { data } = usePanelCommit(BlockEnum.Start)
const count = computed(() => data.value?.variables?.length ?? 0)

type TabName = 'settings' | 'last-run'
const active = ref<TabName>('settings')
</script>

<template>
  <PanelShell :gap="12">
    <ElTabs v-model="active" class="start-panel__tabs">
      <ElTabPane label="设置" name="settings" class="start-panel__tab">
        <VarList :count="count" />
        <div class="start-panel__next">
          <h4 class="start-panel__next-title">下一步</h4>
          <p class="start-panel__next-hint">此工作流中的下一个节点（开发中）</p>
        </div>
      </ElTabPane>
      <ElTabPane label="上次运行" name="last-run" class="start-panel__tab">
        <div class="start-panel__placeholder">暂无运行记录</div>
      </ElTabPane>
    </ElTabs>
  </PanelShell>
</template>

<style lang="scss" scoped>
.start-panel {
  &__tabs {
    :deep(.el-tabs__header) {
      margin-bottom: 12px;
    }

    :deep(.el-tabs__item) {
      font-size: 13px;
    }
  }

  &__tab {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  &__next {
    padding: 12px;
    border: 1px dashed var(--el-border-color);
    border-radius: 10px;
    background: var(--el-fill-color);
  }

  &__next-title {
    margin: 0 0 4px;
    font-size: 13px;
    font-weight: 600;
  }

  &__next-hint {
    margin: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__placeholder {
    padding: 40px 20px;
    border: 1px dashed var(--el-border-color);
    border-radius: 10px;
    text-align: center;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
