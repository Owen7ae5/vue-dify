<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useSlots, watch } from 'vue'
import type { CSSProperties } from 'vue'
import { useInjectBetterTabs } from './context'
import type { BetterTabProps, BetterTabSlotProps, BetterTabsType } from './index.type'

const props = defineProps<BetterTabProps>()

defineOptions({ name: 'BetterTab' })

const slots = useSlots()
const tabs = useInjectBetterTabs()

const active = computed(() => tabs.modelValue.value === props.name)
const slotProps = computed<BetterTabSlotProps>(() => ({ active: active.value }))
const resolvedType = computed<BetterTabsType>(() => props.type ?? tabs.type.value)
const resolvedColor = computed(() => props.color ?? tabs.color.value)
const useCustomColor = computed(() => tabs.mode.value === 'tag' && Boolean(resolvedColor.value))
const tabStyle = computed(() => {
  const parent = tabs.tabStyle.value
  if (!useCustomColor.value || !resolvedColor.value) return parent

  const custom: CSSProperties = {
    '--better-tab-custom-color': resolvedColor.value,
  }
  if (!parent) return custom
  if (typeof parent === 'string') return [parent, custom]
  return { ...parent, ...custom }
})

function onSelect() {
  if (props.disabled) return
  tabs.select(props.name)
}

function onClick() {
  if (tabs.trigger.value === 'click') onSelect()
}

function onMouseenter() {
  if (tabs.trigger.value === 'hover') onSelect()
}

onMounted(() => {
  tabs.register(props.name)
})

onBeforeUnmount(() => {
  tabs.unregister(props.name)
})

watch(
  () => props.name,
  (name, oldName) => {
    if (oldName) tabs.unregister(oldName)
    tabs.register(name)
  },
)
</script>

<template>
  <button
    type="button"
    role="tab"
    class="better-tab"
    :class="[
      `better-tab--${tabs.mode.value}`,
      tabs.mode.value === 'tag' && (useCustomColor ? 'is-custom' : `is-${resolvedType}`),
      tabs.tabClass.value,
      { 'is-active': active, 'is-disabled': disabled },
    ]"
    :style="tabStyle"
    :aria-selected="active"
    :tabindex="active ? 0 : -1"
    :disabled="disabled"
    @click="onClick"
    @mouseenter="onMouseenter"
  >
    <span v-if="slots.prefix" class="better-tab__prefix">
      <slot name="prefix" v-bind="slotProps" />
    </span>
    <span class="better-tab__label">
      <slot v-bind="slotProps">{{ label }}</slot>
    </span>
    <span v-if="slots.suffix" class="better-tab__suffix">
      <slot name="suffix" v-bind="slotProps" />
    </span>
  </button>
</template>

<style scoped lang="scss">
@use './index.scss';
</style>
