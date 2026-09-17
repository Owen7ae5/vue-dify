<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import { createVariableResolver } from '@mg/worker-flow-core/domain/variable'
import type { NodeOutPutVar } from '@mg/worker-flow-core/types/workflow'
import { tryUsePanelHost } from '../../host/panel-host'

const props = defineProps<{
  variables?: NodeOutPutVar[]
}>()

const emit = defineEmits<{
  pick: [value: string]
}>()

const host = tryUsePanelHost()
const resolver = createVariableResolver(host?.rules)
const disabled = computed(() => host?.disabled?.value ?? false)

const groups = computed(() => {
  if (props.variables) return props.variables
  if (!host) return []
  const id = host.nodeId.value
  return id ? resolver.resolve(host.graph.value, id) : []
})

function pick(nodeId: string, variable: string) {
  emit('pick', resolver.serializeTokens([{ kind: 'variable', nodeId, variable }]))
}
</script>

<template>
  <div v-if="groups.length" class="var-picker">
    <div class="var-picker__label">插入变量</div>
    <div v-for="group in groups" :key="group.nodeId" class="var-picker__group">
      <div class="var-picker__title">{{ group.title }}</div>
      <ElButton
        v-for="item in group.vars"
        :key="`${group.nodeId}-${item.variable}`"
        native-type="button"
        :disabled="disabled"
        class="var-picker__chip"
        @click="pick(group.nodeId, item.variable)"
      >
        {{ item.variable }}
      </ElButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.var-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-fill-color);

  &__label,
  &__title {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__title {
    width: 100%;
  }

  &__chip {
    padding: 4px 8px;
    height: auto;
    min-height: 0;
    margin: 0;
    border: 1px solid var(--el-border-color);
    border-radius: 6px;
    background: var(--el-fill-color-blank);
    color: var(--el-text-color-primary);
    font-size: 12px;
    font-weight: 400;
  }
}
</style>
