<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton } from 'element-plus'
import { Plus } from '@lucide/vue'
import { PanelShell, PanelField } from '@mg/worker-flow-nodes/ui/_base/panel'
import {
  PanelInputVarItem,
  PanelInputVarList,
  PanelInputVarDialog,
} from '@mg/worker-flow-nodes/ui/_base/variable'
import { InputVarTypeIcon } from '@mg/worker-flow-nodes/ui/_base/icons'
import { FieldIssue } from '@mg/worker-flow-nodes/ui/_base/controls'
import { usePanelCommit } from '@mg/worker-flow-nodes/ui/_base/host'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { AppMode, BlockEnum, InputVarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

const { list, host, data } = usePanelCommit(BlockEnum.Start)

const disabled = computed(() => host.disabled?.value ?? false)
const isChat = computed(() => host.appMode?.value === AppMode.AdvancedChat)

const variables = list('variables', () => ({
  variable: '',
  label: '',
  type: InputVarType.paragraph,
  required: true,
}))

const sysItems = computed(() => {
  const def = nodeRegistry.get(BlockEnum.Start)
  if (!def?.sysInputVars || !data.value) return []
  return def.sysInputVars(data.value, host.appMode?.value ?? AppMode.Workflow)
})

const editing = ref<number | 'add' | null>(null)

function onConfirm(item: InputVar, target: number | 'add') {
  if (target === 'add') variables.add(item)
  else variables.replace(target, item)
}
</script>

<template>
  <PanelShell :gap="12">
    <PanelField title="输入变量">
      <template #operations>
        <ElButton
          native-type="button"
          text
          size="small"
          class="start-panel__add"
          aria-label="添加变量"
          :disabled="disabled"
          @click="editing = 'add'"
        >
          <Plus :size="16" />
        </ElButton>
      </template>
      <div class="start-panel__vars">
        <PanelInputVarList
          :model-value="variables.items"
          :readonly="disabled"
          @update:model-value="variables.set"
          @edit="editing = $event"
        />
        <ElDivider class="start-panel__vars-divider" />
        <PanelInputVarItem
          v-for="item in sysItems"
          :key="item.variable"
          :item="item"
          readonly
          hoverable
          :show-legacy-badge="item.variable === 'sys.files' && !isChat"
        >
          <template #right>
            <InputVarTypeIcon :type="item.type" class="start-panel__sys-icon" />
          </template>
        </PanelInputVarItem>
      </div>
      <FieldIssue field="variables" />
    </PanelField>

    <PanelInputVarDialog v-model="editing" :items="variables.items" @confirm="onConfirm" />
  </PanelShell>
</template>

<style lang="scss" scoped>
.start-panel__add {
  --el-button-text-color: var(--el-text-color-secondary);
  --el-button-hover-text-color: var(--el-text-color-regular);
  --el-button-hover-bg-color: var(--el-fill-color);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 6px;
}

.start-panel__vars {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.start-panel__sys-icon {
  color: var(--el-text-color-secondary);
}

.start-panel__vars-divider {
  margin: 4px 0;
}
</style>
