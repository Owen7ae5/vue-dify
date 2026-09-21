<script setup lang="ts">
import { computed } from 'vue'
import { ElForm } from 'element-plus'
import { tryUsePanelHost } from '../host/panel-host'

withDefaults(
  defineProps<{
    requireSelected?: boolean
    gap?: number
  }>(),
  {
    requireSelected: true,
    gap: 8,
  },
)

const host = tryUsePanelHost()
const present = computed(() => Boolean(host?.nodeId.value))
const disabled = computed(() => host?.disabled?.value ?? false)
</script>

<template>
  <ElForm
    v-if="!requireSelected || present"
    class="panel-shell"
    label-position="top"
    size="small"
    :disabled="disabled"
    :style="{ '--panel-gap': `${gap}px` }"
    @submit.prevent
  >
    <slot />
  </ElForm>
</template>

<style lang="scss" scoped>
.panel-shell {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: var(--panel-gap, 8px);
}

:deep(.el-form-item) {
  margin-bottom: 0;
}

:deep(.el-form-item__label) {
  height: auto;
  margin-bottom: 6px !important;
  line-height: 1.4;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

:deep(.el-input),
:deep(.el-select),
:deep(.el-textarea),
:deep(.el-input-number) {
  width: 100%;
}
</style>
