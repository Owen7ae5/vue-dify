<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import type { InjectionKey } from 'vue'
import { ElTooltip } from 'element-plus'
import { useLayerConfig } from '@mg/worker-flow-nodes/ui/surface/index'
import { EDITOR_CHROME_UI_KEY } from '@mg/worker-flow-core/domain/ports'
import type { EditorChromeUi } from '@mg/worker-flow-core/domain/ports'
import { isLineOverflowed, readClampOverflow, tooltipOptions } from './overflow'
import type { EllipsisExpandTrigger, EllipsisTooltipOptions } from './overflow'

const props = withDefaults(
  defineProps<{
    expandTrigger?: EllipsisExpandTrigger
    lineClamp?: number | string
    tooltip?: boolean | EllipsisTooltipOptions
  }>(),
  { tooltip: true },
)

defineOptions({ name: 'WfEllipsis' })

const trigger = useTemplateRef<HTMLElement>('trigger')
const inner = useTemplateRef<HTMLElement>('inner')
const overflowed = ref(false)
const expanded = ref(false)
const { teleported } = useLayerConfig()

const clamp = computed(() => {
  if (props.lineClamp === undefined) return undefined
  const n = typeof props.lineClamp === 'number' ? props.lineClamp : Number(props.lineClamp)
  return Number.isFinite(n) ? n : undefined
})

const tip = computed(() => tooltipOptions(props.tooltip))
const chrome = inject(EDITOR_CHROME_UI_KEY as InjectionKey<EditorChromeUi>, null)
const isDark = computed(() => chrome?.isDark.value ?? false)
const tooltipDisabled = computed(
  () => props.tooltip === false || expanded.value || !overflowed.value,
)

function measure() {
  if (expanded.value) return
  const outer = trigger.value
  if (!outer) {
    overflowed.value = false
    return
  }
  if (clamp.value !== undefined) {
    overflowed.value = readClampOverflow(outer)
    return
  }
  const content = inner.value
  overflowed.value = content
    ? isLineOverflowed(content.getBoundingClientRect().width, outer.getBoundingClientRect().width)
    : false
}

function onToggleExpand() {
  if (props.expandTrigger !== 'click') return
  if (!overflowed.value && !expanded.value) return
  expanded.value = !expanded.value
}

watch([() => props.lineClamp, () => props.expandTrigger], () => {
  expanded.value = false
  void nextTick(measure)
})

onMounted(() => {
  void nextTick(measure)
  const node = trigger.value
  if (!node) return
  const observers: Array<{ disconnect: () => void }> = []
  if (typeof ResizeObserver !== 'undefined') {
    const resize = new ResizeObserver(() => measure())
    resize.observe(node)
    observers.push(resize)
  }
  if (typeof MutationObserver !== 'undefined') {
    const mutation = new MutationObserver(() => measure())
    mutation.observe(node, { characterData: true, childList: true, subtree: true })
    observers.push(mutation)
  }
  onUnmounted(() => observers.forEach((observer) => observer.disconnect()))
})
</script>

<template>
  <ElTooltip
    :disabled="tooltipDisabled"
    :placement="tip.placement ?? 'top'"
    :show-after="tip.showAfter ?? 180"
    :teleported="teleported"
    :effect="isDark ? 'dark' : 'light'"
    :popper-style="{
      maxWidth: '280px',
      wordBreak: 'break-all',
      ...tip.popperStyle,
    }"
  >
    <span
      ref="trigger"
      class="ellipsis"
      :class="{
        'ellipsis--clamp': clamp !== undefined && !expanded,
        'ellipsis--expanded': expanded,
        'ellipsis--expandable': expandTrigger === 'click' && (overflowed || expanded),
        'ellipsis--overflowed': overflowed,
      }"
      :style="
        clamp !== undefined && !expanded ? { '-webkit-line-clamp': String(clamp) } : undefined
      "
      v-bind="$attrs"
      @click="onToggleExpand"
    >
      <span v-if="clamp === undefined && !expanded" ref="inner" class="ellipsis__inner">
        <slot />
      </span>
      <slot v-else />
    </span>
    <template #content>
      <slot name="tooltip">
        <slot />
      </slot>
    </template>
  </ElTooltip>
</template>

<style lang="scss" scoped>
.ellipsis {
  display: inline-block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}

.ellipsis__inner {
  vertical-align: inherit;
}

.ellipsis--clamp {
  display: -webkit-inline-box;
  white-space: normal;
  -webkit-box-orient: vertical;
}

.ellipsis--expanded {
  display: inline-block;
  overflow: visible;
  text-overflow: clip;
  white-space: normal;
}

.ellipsis--expandable {
  cursor: pointer;
}
</style>
