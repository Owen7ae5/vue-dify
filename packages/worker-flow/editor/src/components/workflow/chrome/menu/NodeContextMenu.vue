<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import ContextMenu from './ContextMenu.vue'
import { BetterCard } from '@mg/components'
import { chordLabel } from '@mg/worker-flow-editor/composables/hotkeys/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { nodeMenuEntries } from '@mg/worker-flow-core/domain/chrome'
import {
  canChangeNode,
  canDeleteNode,
  canDuplicateNode,
} from '@mg/worker-flow-core/domain/container'
import type {
  NodeMenuAction,
  NodeMenuEntry,
  PopoverBox,
  PopoverPlacement,
} from '@mg/worker-flow-core/domain/chrome'
import { opensConfigPanel } from '@mg/worker-flow-core/domain/node-rules'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  x: number
  y: number
  nodeId: string
  anchor?: PopoverBox | null
  placement?: PopoverPlacement
  offset?: number
}>()

const emit = defineEmits<{
  close: []
}>()

const canvas = useWorkflowStore()
const actions = useGraphActions()
const node = computed(() => canvas.nodes.find((item) => item.id === props.nodeId) ?? null)
const isNote = computed(() => Boolean(node.value && nodeRegistry.isNote(node.value.data.type)))
const openPanel = computed(() => (node.value ? opensConfigPanel(node.value.data.type) : false))
const canCopy = computed(() => Boolean(node.value && canDuplicateNode(node.value)))
const canReplace = computed(() => Boolean(node.value && canChangeNode(node.value)))
const canRemove = computed(() => Boolean(node.value && canDeleteNode(node.value)))
const showAuthor = computed(() => {
  const data = node.value?.data
  return Boolean(data && isNodeType(data, BlockEnum.Note) && data.showAuthor)
})
const entries = computed(() => nodeMenuEntries(isNote.value ? 'note' : 'node'))

function close() {
  emit('close')
}

function disabled(entry: NodeMenuEntry) {
  if (entry.type !== 'item') return false
  if (entry.id === 'copy' || entry.id === 'duplicate') return !canCopy.value
  if (entry.id === 'change') return !canReplace.value
  if (entry.id === 'remove') return !canRemove.value
  return false
}

function shortcut(id: string) {
  return chordLabel(id)
}

function run(id: NodeMenuAction) {
  if (id === 'change') {
    actions.openReplaceSelector(props.nodeId, { x: props.x, y: props.y })
    close()
    return
  }
  if (id === 'copy') {
    actions.copyNode(props.nodeId)
    close()
    return
  }
  if (id === 'duplicate') {
    actions.selectNode(props.nodeId, { openPanel: openPanel.value })
    actions.duplicateSelected()
    close()
    return
  }
  if (id === 'remove') {
    actions.selectNode(props.nodeId, { openPanel: openPanel.value })
    actions.removeSelected()
    close()
    return
  }
  actions.updateNodeData(props.nodeId, { showAuthor: !showAuthor.value }, BlockEnum.Note)
}
</script>

<template>
  <ContextMenu
    :x="x"
    :y="y"
    :anchor="anchor"
    :placement="placement"
    :offset="offset"
    ignore="[data-node-more]"
    @close="close"
  >
    <BetterCard
      data-popover
      data-context-menu
      size="small"
      bordered
      shadow="always"
      :segmented="{ content: true }"
      :content-style="{ padding: '8px' }"
    >
      <div class="node-context-menu">
        <template v-for="entry in entries" :key="entry.id">
          <div v-if="entry.type === 'sep'" class="node-context-menu__sep" />
          <ElButton
            v-else
            native-type="button"
            text
            class="node-context-menu__item"
            :class="{ 'node-context-menu__item--danger': entry.danger }"
            :disabled="disabled(entry)"
            @click="run(entry.id)"
          >
            {{ entry.label }}
            <span
              v-if="entry.switch"
              class="node-context-menu__switch"
              :class="{ 'node-context-menu__switch--on': showAuthor }"
            />
            <span v-else-if="shortcut(entry.id)" class="node-context-menu__kbd">{{
              shortcut(entry.id)
            }}</span>
          </ElButton>
        </template>
      </div>
    </BetterCard>
  </ContextMenu>
</template>

<style lang="scss" scoped>
@use '../style/menu-fields.scss' as menu;

.node-context-menu {
  @include menu.shell;

  &__item {
    @include menu.item;
  }

  &__item--danger {
    @include menu.item-danger;
  }

  &__kbd {
    @include menu.kbd;
  }

  &__sep {
    @include menu.sep;
  }

  &__switch {
    @include menu.switch;
  }
}
</style>
