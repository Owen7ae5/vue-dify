<script setup lang="ts">
import { ElButton } from 'element-plus'
import ContextMenu from './ContextMenu.vue'
import { chordLabel } from '@mg/worker-flow-editor/composables/hotkeys/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { BetterCard } from '@mg/components'

const props = defineProps<{
  x: number
  y: number
  edgeId: string
}>()

const emit = defineEmits<{
  close: []
}>()

const canvas = useWorkflowStore()
const actions = useGraphActions()

function close() {
  emit('close')
}

function remove() {
  const edge = canvas.edges.find((item) => item.id === props.edgeId)
  if (!edge?.selected) return
  actions.removeSelected()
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
      <div class="edge-context-menu">
        <ElButton
          native-type="button"
          text
          type="danger"
          class="edge-context-menu__item edge-context-menu__item--danger"
          @click="remove"
        >
          删除
          <span class="edge-context-menu__kbd">{{ chordLabel('remove') }}</span>
        </ElButton>
      </div>
    </BetterCard>
  </ContextMenu>
</template>

<style lang="scss" scoped>
@use '../style/menu-fields.scss' as menu;

.edge-context-menu {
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
}
</style>
