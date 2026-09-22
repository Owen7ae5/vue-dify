<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import {
  AlignCenterHorizontalIcon,
  AlignCenterVerticalIcon,
  AlignEndHorizontalIcon,
  AlignEndVerticalIcon,
  AlignHorizontalDistributeCenterIcon,
  AlignStartHorizontalIcon,
  AlignStartVerticalIcon,
  AlignVerticalDistributeCenterIcon,
} from '@lucide/vue'
import ContextMenu from './ContextMenu.vue'
import { BetterCard } from '@mg/components'
import { chordLabel } from '@mg/worker-flow-editor/composables/hotkeys/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { AlignKind, DistributeKind } from '@mg/worker-flow-core/domain/graph'
import { canDeleteNode, canDuplicateNode } from '@mg/worker-flow-core/domain/container'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'

defineProps<{
  x: number
  y: number
}>()

const emit = defineEmits<{
  close: []
}>()

const canvas = useWorkflowStore()
const actions = useGraphActions()
const boxed = computed(() => canvas.nodes.filter((node) => node.selected))
const canCopy = computed(() => boxed.value.some((node) => canDuplicateNode(node)))
const canRemove = computed(() => boxed.value.some((node) => canDeleteNode(node)))
const canAlign = computed(() => boxed.value.length >= 2)
const canDistribute = computed(() => boxed.value.length >= 3)

function close() {
  emit('close')
}

function copy() {
  actions.copySelected()
  close()
}

function duplicate() {
  actions.duplicateSelected()
  close()
}

function remove() {
  actions.removeSelected()
  close()
}

function align(kind: AlignKind) {
  actions.alignSelected(kind)
  close()
}

function distribute(kind: DistributeKind) {
  actions.distributeSelected(kind)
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
      <div class="selection-context-menu">
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canCopy"
          @click="copy"
        >
          拷贝
          <span class="selection-context-menu__kbd">{{ chordLabel('copy') }}</span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canCopy"
          @click="duplicate"
        >
          复制
          <span class="selection-context-menu__kbd">{{ chordLabel('duplicate') }}</span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canRemove"
          @click="remove"
        >
          删除
          <span class="selection-context-menu__kbd">{{ chordLabel('remove') }}</span>
        </ElButton>
        <div class="selection-context-menu__sep" />
        <div class="selection-context-menu__label">垂直方向</div>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canAlign"
          @click="align(AlignKind.top)"
        >
          <span class="selection-context-menu__left">
            <AlignStartVerticalIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            顶部对齐
          </span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canAlign"
          @click="align(AlignKind.middle)"
        >
          <span class="selection-context-menu__left">
            <AlignCenterVerticalIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            中部对齐
          </span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canAlign"
          @click="align(AlignKind.bottom)"
        >
          <span class="selection-context-menu__left">
            <AlignEndVerticalIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            底部对齐
          </span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canDistribute"
          @click="distribute(DistributeKind.vertical)"
        >
          <span class="selection-context-menu__left">
            <AlignVerticalDistributeCenterIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            垂直等间距
          </span>
        </ElButton>
        <div class="selection-context-menu__sep" />
        <div class="selection-context-menu__label">水平方向</div>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canAlign"
          @click="align(AlignKind.left)"
        >
          <span class="selection-context-menu__left">
            <AlignStartHorizontalIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            左对齐
          </span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canAlign"
          @click="align(AlignKind.center)"
        >
          <span class="selection-context-menu__left">
            <AlignCenterHorizontalIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            居中对齐
          </span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canAlign"
          @click="align(AlignKind.right)"
        >
          <span class="selection-context-menu__left">
            <AlignEndHorizontalIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            右对齐
          </span>
        </ElButton>
        <ElButton
          native-type="button"
          text
          class="selection-context-menu__item"
          :disabled="!canDistribute"
          @click="distribute(DistributeKind.horizontal)"
        >
          <span class="selection-context-menu__left">
            <AlignHorizontalDistributeCenterIcon
              class="selection-context-menu__ico"
              :stroke-width="1.75"
              aria-hidden="true"
            />
            水平等间距
          </span>
        </ElButton>
      </div>
    </BetterCard>
  </ContextMenu>
</template>

<style lang="scss" scoped>
@use '../style/menu-fields.scss' as menu;

.selection-context-menu {
  @include menu.shell;

  &__item {
    @include menu.item;
  }

  &__label {
    @include menu.label;
  }

  &__left {
    @include menu.left;
  }

  &__ico {
    @include menu.ico;
  }

  &__kbd {
    @include menu.kbd;
  }

  &__sep {
    @include menu.sep;
  }
}
</style>
