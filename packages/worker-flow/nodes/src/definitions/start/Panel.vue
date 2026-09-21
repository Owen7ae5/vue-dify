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
import { AppMode, BlockEnum, InputVarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

const { list, host } = usePanelCommit(BlockEnum.Start)

const disabled = computed(() => host.disabled?.value ?? false)
const isChat = computed(() => host.appMode?.value === AppMode.AdvancedChat)

const variables = list('variables', () => ({
  variable: '',
  label: '',
  type: InputVarType.paragraph,
  required: true,
}))

/** 上游底部恒挂 userinput.files（workflow 带 LEGACY），chat 模式再挂 userinput.query。本地对应 sys.*。 */
const sysQueryItem: InputVar = {
  variable: 'sys.query',
  label: '',
  type: InputVarType.paragraph,
  required: false,
}
const sysFilesItem: InputVar = {
  variable: 'sys.files',
  label: '',
  type: InputVarType.multiFiles,
  required: false,
}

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
        <PanelInputVarItem v-if="isChat" :item="sysQueryItem" readonly>
          <template #right>
            <InputVarTypeIcon :type="sysQueryItem.type" class="start-panel__sys-icon" />
          </template>
        </PanelInputVarItem>
        <PanelInputVarItem :item="sysFilesItem" readonly :show-legacy-badge="!isChat">
          <template #right>
            <InputVarTypeIcon :type="sysFilesItem.type" class="start-panel__sys-icon" />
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
</style>
