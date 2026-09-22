<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { SearchIcon } from '@lucide/vue'
import {
  ElButton,
  ElInput,
  ElSpace,
  ElPopover,
  type InputInstance,
  type Measurable,
} from 'element-plus'
import { BlockIcon } from '@mg/worker-flow-nodes/ui/index'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import {
  DEFAULT_SELECTOR_OFFSET,
  commitSelector,
  filterPaletteMetas,
  groupPaletteMetas,
  selectorAllowed,
  selectorTitle,
  type PaletteMeta,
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
import { BetterCard } from '@mg/components'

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
const tipItem = ref<PaletteMeta | null>(null)
const tipVirtualRef = ref<Measurable | undefined>()

watch(
  () => canvas.selector.open,
  async (open) => {
    tipItem.value = null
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

watch(items, (list) => {
  if (!tipItem.value) return
  if (!list.some((item) => item.type === tipItem.value?.type)) tipItem.value = null
})

function showTip(item: PaletteMeta, event: MouseEvent) {
  const current = event.currentTarget
  if (!(current instanceof HTMLElement)) return
  tipItem.value = item
  tipVirtualRef.value = current
}

function hideTip(event: MouseEvent) {
  const next = event.relatedTarget
  if (
    next instanceof Element &&
    (next.closest('.block-selector__tip') || next.closest('.block-selector__item'))
  ) {
    return
  }
  tipItem.value = null
}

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
    :gpu-acceleration="false"
    :popper-class="layerPopperClass(theme.isDark)"
  >
    <BetterCard
      v-if="canvas.selector.open"
      class="block-selector"
      data-popover
      size="small"
      bordered
      shadow="always"
      :segmented="{ content: true }"
      content-scrollable
      :header-style="{ padding: '12px 12px 8px' }"
      :content-style="{ padding: '8px' }"
    >
      <template #header>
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
      </template>

      <div class="block-selector__list">
        <section v-for="group in groups" :key="group.group" class="block-selector__group">
          <h3 v-if="group.title" class="block-selector__group-title">{{ group.title }}</h3>
          <ElButton
            v-for="item in group.children"
            :key="item.type"
            native-type="button"
            text
            class="block-selector__item"
            @mouseenter="showTip(item, $event)"
            @mouseleave="hideTip"
            @click.stop="pick(item.type, $event)"
          >
            <ElSpace>
              <BlockIcon :type="item.type" />
              <strong class="block-selector__name">{{ item.title }}</strong>
            </ElSpace>
          </ElButton>
        </section>
        <div v-if="!items.length" class="block-selector__empty">没有匹配的节点</div>
      </div>
      <ElPopover
        v-if="tipItem"
        virtual-triggering
        :virtual-ref="tipVirtualRef"
        :visible="true"
        placement="right"
        :offset="0"
        :show-arrow="false"
        transition="none"
        :teleported="false"
        strategy="fixed"
        :persistent="false"
        width="auto"
        :popper-class="layerPopperClass(theme.isDark)"
      >
        <BetterCard
          class="block-selector__tip"
          data-popover
          size="small"
          bordered
          shadow="always"
          :header-style="{ paddingBottom: '0' }"
          :content-style="{ paddingTop: '0', paddingBottom: '0' }"
          @mouseleave="hideTip"
        >
          <template #header>
            <ElSpace>
              <BlockIcon :type="tipItem.type" />
              <strong class="block-selector__tip-title">{{ tipItem.title }}</strong>
            </ElSpace>
          </template>
          <p v-if="tipItem.description" class="block-selector__tip-desc">
            {{ tipItem.description }}
          </p>
        </BetterCard>
      </ElPopover>
    </BetterCard>
  </ElPopover>
</template>

<style lang="scss" scoped>
.block-selector {
  width: 300px;
  height: min(500px, calc(100vh - 24px));

  &__head {
    flex: 1;
    min-width: 0;
  }

  &__heading {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__search {
    margin-top: 8px;
  }

  &__group-title {
    padding: 0 8px;
    font-size: var(--el-font-size-small);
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
    font-size: var(--el-font-size-base);

    &:hover {
      background: var(--el-fill-color-light);
    }
  }

  &__name {
    font-weight: 500;
  }

  &__tip {
    width: 200px;
  }

  &__tip-title {
    font-size: var(--better-card-title-size);
    font-weight: 600;
  }

  &__tip-desc {
    font-size: var(--el-font-size-small);
    color: var(--el-text-color-secondary);
    line-height: 1.6;
  }

  &__empty {
    padding: 16px;
    text-align: center;
    font-size: var(--el-font-size-small);
    color: var(--el-text-color-secondary);
  }
}
</style>
