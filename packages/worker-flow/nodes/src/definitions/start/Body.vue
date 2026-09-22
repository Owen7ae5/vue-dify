<script setup lang="ts">
import { computed } from 'vue'
import { Variable } from '@lucide/vue'
import { InputVarTypeIcon } from '@mg/worker-flow-nodes/ui/_base/icons'
import { useNodeView } from '@mg/worker-flow-nodes/ui/bodies/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { BetterCard } from '@mg/components'
defineOptions({ name: 'StartNodeBody' })

const { data } = useNodeView(BlockEnum.Start)

// 上游 start/node.tsx：每行一个 pill（变量名 + REQUIRED + 输入类型图标），空列表不渲染。
const vars = computed(() => data.value.variables ?? [])
</script>

<template>
  <div v-if="vars.length" class="start-body">
    <BetterCard
      v-for="item in vars"
      :key="item.variable"
      size="small"
      embedded
      :content-style="{ padding: '0 10px' }"
    >
      <div class="start-body__row">
        <div class="start-body__name">
          <Variable :size="14" class="start-body__icon" />
          <span class="start-body__var">{{ item.variable }}</span>
        </div>
        <div class="start-body__meta">
          <span v-if="item.required" class="start-body__required">必填</span>
          <InputVarTypeIcon :type="item.type" class="start-body__type" />
        </div>
      </div>
    </BetterCard>
  </div>
</template>

<style scoped>
.start-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
}
.start-body__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
}

.start-body__name {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.start-body__icon {
  flex: none;
  color: var(--el-color-primary);
}

.start-body__var {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 500;
  color: var(--el-text-color-regular);
}

.start-body__meta {
  display: flex;
  align-items: center;
  margin-left: 8px;
  flex: none;
}

.start-body__required {
  margin-right: 4px;
  font-size: 10px;
  line-height: 14px;
  color: var(--el-text-color-regular);
}

.start-body__type {
  color: var(--el-text-color-regular);
}
</style>
