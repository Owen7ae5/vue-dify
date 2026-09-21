<script setup lang="ts">
import { computed, provide, shallowRef, watch } from 'vue'
import { ElButton, ElInput, ElTooltip } from 'element-plus'
import { BlockIcon } from '@mg/worker-flow-nodes/ui/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { PANEL_NODE_ID_KEY } from '@mg/worker-flow-editor/composables/useNodeData'
import { createEditorPanelHost } from '@mg/worker-flow-editor/composables/createEditorPanelHost'
import { shouldClearClickOnPanelClose } from '@mg/worker-flow-core/domain/chrome'
import {
  getNodeKind,
  isEndType,
  isStartType,
  opensConfigPanel,
} from '@mg/worker-flow-core/domain/node-rules'
import { getNodePanel } from '@mg/worker-flow-nodes/ui/panels/index'
import { providePanelHost } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { EditorMode } from '@mg/worker-flow-core/types/workflow'
import ErrorStrategyFields from './ErrorStrategyFields.vue'

const workflow = useWorkflowStore()
const ui = useUiStore()
const actions = useGraphActions()
const node = computed(() => ui.selectedNode)
const data = computed(() => ui.selectedData)
const isPreview = computed(() => ui.editorMode === EditorMode.Preview)
const showPanel = computed(() => (data.value ? opensConfigPanel(data.value.type) : false))
const open = computed(() => Boolean(node.value && data.value && ui.panelOpen && showPanel.value))
const heldId = shallowRef<string | null>(null)
const heldData = computed(() => {
  const id = heldId.value
  if (!id) return null
  return workflow.nodes.find((item) => item.id === id)?.data ?? null
})
const panel = computed(() => (heldData.value ? getNodePanel(heldData.value.type) : undefined))
const showError = computed(() => {
  const type = heldData.value?.type
  if (!type) return false
  const kind = getNodeKind(type)
  if (kind !== 'base' && kind !== 'container') return false
  return !isStartType(type) && !isEndType(type)
})

provide(PANEL_NODE_ID_KEY, heldId)
providePanelHost(createEditorPanelHost(heldId))

watch(
  () => (open.value ? (node.value?.id ?? null) : null),
  (id) => {
    heldId.value = id
  },
  { immediate: true },
)

function onTitle(value: string) {
  const id = heldId.value
  if (!id) return
  actions.updateNodeData(id, { title: value })
}

function onDesc(value: string) {
  const id = heldId.value
  if (!id) return
  actions.updateNodeData(id, { desc: value })
}

function dismiss() {
  if (!showPanel.value) return
  if (!shouldClearClickOnPanelClose(ui.panelOpen)) return
  actions.selectNode(null)
}
</script>

<template>
  <aside v-if="open && heldData" class="node-inspector node-inspector--open" data-node-panel>
    <header class="node-inspector__header">
      <BlockIcon :type="heldData.type" />
      <ElInput
        class="node-inspector__title"
        :model-value="heldData.title"
        :disabled="isPreview"
        @update:model-value="onTitle"
      />
      <ElTooltip content="关闭" placement="left" :show-after="180">
        <ElButton native-type="button" text circle size="small" aria-label="关闭" @click="dismiss">
          ×
        </ElButton>
      </ElTooltip>
    </header>
    <div class="node-inspector__body">
      <ElInput
        class="node-inspector__desc"
        type="textarea"
        :rows="2"
        :model-value="heldData.desc"
        placeholder="节点描述"
        :disabled="isPreview"
        @update:model-value="onDesc"
      />
      <ErrorStrategyFields v-if="showError" />
      <component :is="panel" />
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.node-inspector {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  background: var(--el-bg-color);
  border-left: 1px solid var(--el-border-color);

  &__header {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    padding: 14px 16px;
    border-bottom: 1px solid var(--el-border-color);
  }

  &__title {
    flex: 1;
    min-width: 0;
  }

  &__body {
    flex: 1;
    overflow: auto;
    padding: 16px;
  }

  &__desc {
    margin-bottom: 12px;
  }
}
</style>
