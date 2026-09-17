<script setup lang="ts">
import { computed } from 'vue'
import { useWorkflowMeta } from '@mg/worker-flow-editor/composables/useWorkflowMeta'
import VariableListCard from '../components/VariableListCard.vue'
import { systemVarCatalog } from './catalog'

defineOptions({ name: 'SystemVariables' })

const { appMode } = useWorkflowMeta()
const rows = computed(() => systemVarCatalog(appMode.value))
</script>

<template>
  <div class="system-variables" data-system-variables-pane>
    <p class="system-variables__desc">
      系统变量是全局只读变量，可在任意节点中直接引用，无需连线。
    </p>
    <div class="system-variables__list">
      <VariableListCard
        v-for="item in rows"
        :key="item.name"
        locked
        :name="`sys.${item.name}`"
        :type-label="item.value_type"
        :summary="item.description"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.system-variables {
  display: grid;
  align-content: start;
  gap: 12px;
  min-height: 0;
  overflow: auto;
  padding: 16px;

  &__desc {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }

  &__list {
    display: grid;
    gap: 8px;
  }
}
</style>
