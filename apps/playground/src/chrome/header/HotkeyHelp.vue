<script setup lang="ts">
import { KeyboardIcon } from '@lucide/vue'
import { ElButton, ElDialog, ElTag, ElTooltip } from 'element-plus'
import { useWorkflowHotkeys } from '@mg/worker-flow-editor'
import { useLayerConfig } from '@mg/worker-flow-nodes/ui/surface/layer'

const { suspended, setSuspended, helpItems } = useWorkflowHotkeys()
const { teleported } = useLayerConfig()

function openHelp() {
  setSuspended(true)
}
</script>

<template>
  <span class="hotkey-help">
    <ElTooltip content="快捷键" placement="bottom" :show-after="180">
      <ElButton
        native-type="button"
        size="small"
        class="hotkey-help__trigger"
        :type="suspended ? 'primary' : 'default'"
        aria-label="快捷键"
        aria-haspopup="dialog"
        :aria-expanded="suspended"
        @click="openHelp"
      >
        <KeyboardIcon :size="16" :stroke-width="1.75" aria-hidden="true" />
      </ElButton>
    </ElTooltip>

    <ElDialog
      :model-value="suspended"
      title="快捷键"
      width="420px"
      align-center
      :append-to-body="teleported"
      :close-on-press-escape="true"
      :trap-focus="true"
      @update:model-value="setSuspended"
    >
      <ul class="hotkey-help__shortcuts">
        <li v-for="item in helpItems" :key="item.id" class="hotkey-help__row">
          <span>{{ item.title }}</span>
          <ElTag type="info" size="small" effect="light">
            <kbd class="hotkey-help__kbd">{{ item.keys }}</kbd></ElTag
          >
        </li>
      </ul>
    </ElDialog>
  </span>
</template>

<style lang="scss" scoped>
.hotkey-help {
  display: inline-flex;
  align-items: center;

  &__trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  &__shortcuts {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    font-size: 13px;
    color: var(--el-text-color-primary);
  }

  &__kbd {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
  }
}
</style>
