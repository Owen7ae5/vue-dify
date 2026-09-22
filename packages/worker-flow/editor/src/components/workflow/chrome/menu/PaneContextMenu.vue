<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { ElButton, ElUpload, type UploadFile, type UploadInstance } from 'element-plus'
import ContextMenu from './ContextMenu.vue'
import { BetterCard } from '@mg/components'
import { chordLabel } from '@mg/worker-flow-editor/composables/useWorkflowHotkeys'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { useWorkflowDsl } from '@mg/worker-flow-editor/composables/useWorkflowDsl'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  x: number
  y: number
  flowX: number
  flowY: number
}>()

const emit = defineEmits<{
  close: []
}>()

const ui = useUiStore()
const actions = useGraphActions()
const dsl = useWorkflowDsl()
const uploadRef = useTemplateRef<UploadInstance>('uploadRef')
const canPaste = computed(() => Boolean(ui.clipboard?.nodes.length))

function close() {
  emit('close')
}

function addNode() {
  actions.openPaneSelector({ x: props.x, y: props.y, flowX: props.flowX, flowY: props.flowY })
  close()
}

function addNote(event: MouseEvent) {
  // 幽灵锚点跟当前指针，不是右键开菜单时的坐标（菜单项相对右键点有偏移）
  actions.startCandidate(BlockEnum.Note, { x: event.clientX, y: event.clientY })
  close()
}

function exportDsl() {
  dsl.downloadDsl()
  close()
}

function pasteHere() {
  // 菜单不等待粘贴完成即关闭，是有意的 fire-and-forget
  void actions.pasteAt({ x: props.flowX, y: props.flowY })
  close()
}

function onImport(file: UploadFile) {
  const raw = file.raw
  if (!raw) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      dsl.importDsl(typeof reader.result === 'string' ? reader.result : '')
    } catch (error) {
      ui.flashNotice(error instanceof Error ? error.message : '导入失败')
    }
  }
  reader.readAsText(raw)
  uploadRef.value?.clearFiles()
  close()
}
</script>

<template>
  <ContextMenu :x="x" :y="y" @close="close">
    <BetterCard
      data-popover
      data-context-menu
      size="small"
      bordered
      shadow="always"
      :segmented="{ content: true }"
      :content-style="{ padding: '8px' }"
    >
      <div class="pane-context-menu">
        <ElButton native-type="button" text class="pane-context-menu__item" @click="addNode">
          添加节点
        </ElButton>
        <ElButton native-type="button" text class="pane-context-menu__item" @click="addNote">
          添加注释
        </ElButton>
        <div class="pane-context-menu__sep" />
        <ElButton
          native-type="button"
          text
          class="pane-context-menu__item"
          :disabled="!canPaste"
          @click="pasteHere"
        >
          粘贴到这里
          <span class="pane-context-menu__kbd">{{ chordLabel('paste') }}</span>
        </ElButton>
        <div class="pane-context-menu__sep" />
        <ElButton native-type="button" text class="pane-context-menu__item" @click="exportDsl">
          导出 DSL
        </ElButton>
        <ElUpload
          ref="uploadRef"
          class="pane-context-menu__import"
          action="#"
          accept=".yml,.yaml"
          :auto-upload="false"
          :show-file-list="false"
          :on-change="onImport"
        >
          <ElButton native-type="button" text class="pane-context-menu__item">导入应用</ElButton>
        </ElUpload>
      </div>
    </BetterCard>
  </ContextMenu>
</template>

<style lang="scss" scoped>
@use '../style/menu-fields.scss' as menu;

.pane-context-menu {
  @include menu.shell;

  &__item {
    @include menu.item;
  }

  &__kbd {
    @include menu.kbd;
  }

  &__sep {
    @include menu.sep;
  }

  &__import {
    width: 100%;

    :deep(.el-upload) {
      display: block;
      width: 100%;
    }
  }
}
</style>
