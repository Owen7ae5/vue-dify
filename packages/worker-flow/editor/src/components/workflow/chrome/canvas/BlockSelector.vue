<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { SearchIcon } from '@lucide/vue'
import { ElButton, ElInput, ElSpace, ElPopover, type InputInstance } from 'element-plus'
import { BlockIcon } from '@mg/worker-flow-nodes/ui/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import {
  DEFAULT_SELECTOR_OFFSET,
  commitSelector,
  filterPaletteMetas,
  groupPaletteMetas,
  selectorAllowed,
  selectorTitle,
} from '@mg/worker-flow-core/domain/chrome'
import {
  layerPopperClass,
  popoverVisible,
  useLayerConfig,
  virtualTrigger,
} from '@mg/worker-flow-nodes/ui/surface/index'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { useWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useWorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'
import { useThemeStore } from '@mg/worker-flow-editor/stores/theme/index'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const props = withDefaults(
  defineProps<{
    offset?: number
  }>(),
  { offset: DEFAULT_SELECTOR_OFFSET },
)
const CURSOR_GAP = 10

const workflow = useWorkflowStore()
const theme = useThemeStore()
const { teleported } = useLayerConfig()
const canvas = useCanvasStore()
const meta = useWorkflowMetaStore()
const actions = useGraphActions()
const keyword = ref('')
const searchRef = useTemplateRef<InputInstance>('searchRef')

watch(
  () => canvas.selector.open,
  async (open) => {
    if (!open) return
    keyword.value = ''
    await nextTick()
    searchRef.value?.focus()
  },
)

const source = computed(
  () => workflow.nodes.find((node) => node.id === canvas.selector.sourceId) ?? null,
)

const target = computed(
  () => workflow.nodes.find((node) => node.id === canvas.selector.targetId) ?? null,
)

const heading = computed(() => selectorTitle(canvas.selector.mode))

const items = computed(() => {
  const allowed = selectorAllowed(canvas.selector.mode, {
    appMode: meta.appMode,
    sourceType: source.value?.data.type,
    targetType: target.value?.data.type,
    sourceInside: Boolean(source.value?.parentNode),
    targetInside: Boolean(target.value?.parentNode),
  })
  return filterPaletteMetas(nodeRegistry.paletteMetas(), allowed, keyword.value)
})

const groups = computed(() => groupPaletteMetas(items.value))

function pick(type: BlockEnum, event: MouseEvent) {
  commitSelector(canvas.selector.mode, type, {
    place: actions.place,
    startCandidate: (block) =>
      actions.startCandidate(block, { x: event.clientX, y: event.clientY }),
  })
}

function closeSelector() {
  actions.closeSelector()
}

function onVisible(open: boolean) {
  if (!open) closeSelector()
}

const triggerRef = computed(() => {
  const anchor = canvas.selector.anchor
  if (anchor) return virtualTrigger(anchor)
  return virtualTrigger({
    x: canvas.selector.x + CURSOR_GAP,
    y: canvas.selector.y + CURSOR_GAP,
  })
})

const placement = computed(() => canvas.selector.anchor?.placement ?? 'bottom-start')

const popoverOffset = computed(() => canvas.selector.anchor?.offset ?? props.offset)
</script>

<template>
  <ElPopover
    v-bind="popoverVisible(canvas.selector.open, onVisible)"
    virtual-triggering
    :virtual-ref="triggerRef"
    :placement="placement"
    :show-arrow="false"
    :offset="popoverOffset"
    :teleported="teleported"
    :persistent="false"
    :hide-after="0"
    :show-after="0"
    trigger="click"
    width="auto"
    :popper-class="layerPopperClass(theme.isDark)"
  >
    <div v-if="canvas.selector.open" class="block-selector" data-popover>
      <header class="block-selector__head">
        <div class="block-selector__heading">{{ heading }}</div>
        <ElInput
          ref="searchRef"
          v-model="keyword"
          class="block-selector__search"
          placeholder="搜索节点"
        >
          <template #prefix>
            <SearchIcon :size="14" :stroke-width="2" aria-hidden="true" />
          </template>
        </ElInput>
      </header>
      <div class="block-selector__list">
        <section v-for="group in groups" :key="group.group" class="block-selector__group">
          <h3 v-if="group.title" class="block-selector__group-title">{{ group.title }}</h3>
          <ElPopover
            v-for="item in group.children"
            :key="item.type"
            trigger="hover"
            placement="right"
            :show-arrow="false"
            :offset="16"
            transition="none"
            :show-after="0"
            :hide-after="0"
            :teleported="teleported"
            :persistent="false"
            width="auto"
            :popper-class="layerPopperClass(theme.isDark)"
          >
            <template #reference>
              <ElButton
                native-type="button"
                text
                class="block-selector__item"
                @click.stop="pick(item.type, $event)"
              >
                <ElSpace>
                  <BlockIcon :type="item.type" />
                  <strong class="block-selector__name">{{ item.title }}</strong>
                </ElSpace>
              </ElButton>
            </template>
            <div class="block-selector__tip" data-popover>
              <ElSpace>
                <BlockIcon :type="item.type" />
                <strong class="block-selector__tip-title">{{ item.title }}</strong>
              </ElSpace>
              <p v-if="item.description" class="block-selector__tip-desc">{{ item.description }}</p>
            </div>
          </ElPopover>
        </section>
        <div v-if="!items.length" class="block-selector__empty">没有匹配的节点</div>
      </div>
    </div>
  </ElPopover>
</template>

<style lang="scss" scoped>
.block-selector {
  display: flex;
  flex-direction: column;
  width: 320px;
  min-height: min(500px, calc(100vh - 24px));
  max-height: min(500px, calc(100vh - 24px));
  overflow: hidden;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color);
  border-radius: 16px;
  box-shadow: var(--el-box-shadow);

  &__head {
    flex-shrink: 0;
    padding: 12px 12px 8px;
    border-bottom: 1px solid var(--el-border-color);
    background: var(--el-bg-color);
  }

  &__heading {
    font-size: 13px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__search {
    margin-top: 8px;
  }

  &__list {
    flex: 1;
    overflow: auto;
    padding: 8px;
  }

  &__group {
    & + & {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid var(--el-border-color);
    }
  }

  &__group-title {
    padding: 0 8px;
    font-size: 11px;
    font-weight: 600;
    color: var(--el-text-color-secondary);
    text-transform: uppercase;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: start;
    width: 100%;
    padding: 6px 8px;
    border-radius: 8px;
    font-size: 12px;
    color: var(--el-text-color-primary);

    &:hover {
      background: var(--el-fill-color-light);
    }
  }

  &__name {
    font-weight: 500;
  }

  &__tip {
    width: 220px;
    padding: 12px;
    background: var(--el-bg-color);
    border-radius: 12px;
  }

  &__tip-title {
    font-size: 13px;
    font-weight: 600;
  }

  &__tip-desc {
    margin-top: 4px;
    font-size: 11px;
    color: var(--el-text-color-secondary);
    line-height: 1.6;
  }

  &__empty {
    padding: 16px;
    text-align: center;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
