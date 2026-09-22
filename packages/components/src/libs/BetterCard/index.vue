<script setup lang="ts">
import { computed, ref, useSlots, watch } from 'vue'
import { ElCollapse, ElCollapseItem, ElIcon, ElScrollbar } from 'element-plus'
import { ArrowRight, Close } from '@element-plus/icons-vue'
import type { BetterCardProps, BetterCardTriggerArea } from './index.type'

const props = withDefaults(defineProps<BetterCardProps>(), {
  title: '',
  bordered: false,
  segmented: false,
  size: 'medium',
  shadow: 'never',
  closable: false,
  embedded: false,
  contentScrollable: false,
  collapsible: false,
  collapsed: undefined,
  defaultCollapsed: false,
  triggerArea: () => ['main', 'arrow', 'extra'],
})

const emit = defineEmits<{
  close: []
  'update:collapsed': [value: boolean]
  'collapse-change': [value: boolean]
}>()

defineOptions({ name: 'BetterCard' })

const COLLAPSE_PANEL_NAME = 'panel'

const slots = useSlots()

const innerCollapsed = ref(props.defaultCollapsed)

const isCollapsed = computed({
  get: () => props.collapsed ?? innerCollapsed.value,
  set: (value: boolean) => {
    if (props.collapsed === undefined) {
      innerCollapsed.value = value
    }
    emit('update:collapsed', value)
    emit('collapse-change', value)
  },
})

const activeNames = computed({
  get: () => (isCollapsed.value ? [] : [COLLAPSE_PANEL_NAME]),
  set: (value: string | string[]) => {
    const names = Array.isArray(value) ? value : value ? [value] : []
    isCollapsed.value = !names.includes(COLLAPSE_PANEL_NAME)
  },
})

watch(
  () => props.defaultCollapsed,
  (value) => {
    if (props.collapsed === undefined) {
      innerCollapsed.value = value
    }
  },
)

const segmentedConfig = computed(() => {
  if (!props.segmented) {
    return { content: false, footer: false, action: false }
  }

  if (props.segmented === true) {
    return { content: true, footer: true, action: true }
  }

  return {
    content: props.segmented.content ?? false,
    footer: props.segmented.footer ?? false,
    action: props.segmented.action ?? false,
  }
})

const hasCover = computed(() => Boolean(slots.cover))
const hasHeaderSlot = computed(() => Boolean(slots.header))
const hasTitleSlot = computed(() => Boolean(slots.title))
const hasHeaderExtraSlot = computed(() => Boolean(slots['header-extra']))
const hasContentSlot = computed(() => Boolean(slots.default))
const hasFooterSlot = computed(() => Boolean(slots.footer))
const hasActionSlot = computed(() => Boolean(slots.action))

const showHeader = computed(() =>
  Boolean(
    props.title ||
    hasHeaderSlot.value ||
    hasTitleSlot.value ||
    hasHeaderExtraSlot.value ||
    props.closable ||
    props.collapsible,
  ),
)

const showHeaderExtra = computed(() => hasHeaderExtraSlot.value || props.closable)

const showBody = computed(() => hasContentSlot.value || hasFooterSlot.value || hasActionSlot.value)

const isBodyCollapsed = computed(() => props.collapsible && isCollapsed.value)

const contentSegmentClass = computed(() => {
  const segmented = segmentedConfig.value.content
  if (!segmented) return ''

  const hasSectionAbove = showHeader.value || hasCover.value
  if (!hasSectionAbove) return ''

  return segmented === 'soft'
    ? 'better-card__content--soft-segmented'
    : 'better-card__content--segmented'
})

const footerSegmentClass = computed(() => {
  const segmented = segmentedConfig.value.footer
  if (!segmented) return ''

  const hasSectionAbove = hasContentSlot.value || showHeader.value || hasCover.value
  if (!hasSectionAbove) return ''

  return segmented === 'soft'
    ? 'better-card__footer--soft-segmented'
    : 'better-card__footer--segmented'
})

const actionSegmentClass = computed(() => {
  const segmented = segmentedConfig.value.action
  if (!segmented) return ''

  const hasSectionAbove =
    hasFooterSlot.value || hasContentSlot.value || showHeader.value || hasCover.value
  if (!hasSectionAbove) return ''

  return segmented === 'soft'
    ? 'better-card__action--soft-segmented'
    : 'better-card__action--segmented'
})

const cardClass = computed(() => [
  `better-card--${props.size}`,
  `better-card--shadow-${props.shadow}`,
  {
    'better-card--bordered': props.bordered,
    'better-card--embedded': props.embedded,
    'better-card--collapsible': props.collapsible,
    'better-card--collapsed': isBodyCollapsed.value,
    'better-card--scrollable': props.contentScrollable,
  },
])

const triggerAreaSet = computed(() => new Set(props.triggerArea))

function isTriggerArea(area: BetterCardTriggerArea) {
  return triggerAreaSet.value.has(area)
}

const INTERACTIVE_SELECTOR = 'button, a, input, textarea, select'

function isInteractiveEvent(e?: MouseEvent) {
  const target = e?.target
  if (!(target instanceof Element)) return false
  return Boolean(target.closest(INTERACTIVE_SELECTOR))
}

function handleTriggerAreaClick(area: BetterCardTriggerArea, e?: MouseEvent) {
  e?.stopPropagation()
  if (!props.collapsible || !isTriggerArea(area)) return
  // extra / main 里的按钮（清空、展开、关闭等）自己处理点击，不参与区域折叠
  if (isInteractiveEvent(e)) return
  toggleCollapse()
}

function toggleCollapse() {
  if (!props.collapsible) return
  isCollapsed.value = !isCollapsed.value
}

function expand() {
  isCollapsed.value = false
}

function collapse() {
  isCollapsed.value = true
}

function handleClose() {
  emit('close')
}
defineExpose({
  toggleCollapse,
  expand,
  collapse,
  collapsed: isCollapsed,
})
</script>

<template>
  <div class="better-card" :class="cardClass">
    <div v-if="hasCover" class="better-card__cover">
      <slot name="cover" />
    </div>

    <ElCollapse v-if="collapsible" v-model="activeNames" class="better-card__collapse">
      <ElCollapseItem :name="COLLAPSE_PANEL_NAME">
        <template #title>
          <div
            class="better-card__header-inner"
            :class="{ 'better-card__header-inner--trigger': isTriggerArea('main') }"
            :style="headerStyle"
            @click="handleTriggerAreaClick('main', $event)"
          >
            <slot name="header" :collapsed="isCollapsed" :toggle="toggleCollapse">
              <div class="better-card__header-main">
                <slot name="title" :collapsed="isCollapsed">
                  <span v-if="title" class="better-card__title">{{ title }}</span>
                </slot>
              </div>
            </slot>

            <div
              v-if="showHeaderExtra"
              class="better-card__header-extra"
              :class="{ 'better-card__header-extra--trigger': isTriggerArea('extra') }"
              @click="handleTriggerAreaClick('extra', $event)"
            >
              <slot name="header-extra" :collapsed="isCollapsed" :toggle="toggleCollapse" />

              <button
                v-if="closable"
                type="button"
                class="better-card__close-btn"
                aria-label="关闭"
                @click.stop="handleClose"
              >
                <ElIcon>
                  <Close />
                </ElIcon>
              </button>
            </div>
          </div>
        </template>
        <template #icon="{ isActive }">
          <ElIcon
            class="el-collapse-item__arrow"
            :class="{
              'is-active': isActive,
              'better-card__arrow--trigger': isTriggerArea('arrow'),
            }"
            @click="handleTriggerAreaClick('arrow', $event)"
          >
            <ArrowRight />
          </ElIcon>
        </template>

        <div v-if="showBody" class="better-card__body">
          <ElScrollbar
            v-if="contentScrollable && hasContentSlot"
            class="better-card__content-scrollbar"
            :class="contentSegmentClass"
          >
            <div class="better-card__content" :style="contentStyle">
              <slot />
            </div>
          </ElScrollbar>

          <div
            v-else-if="hasContentSlot"
            class="better-card__content"
            :class="contentSegmentClass"
            :style="contentStyle"
          >
            <slot />
          </div>

          <div
            v-if="hasFooterSlot"
            class="better-card__footer"
            :class="footerSegmentClass"
            :style="footerStyle"
          >
            <slot name="footer" :collapsed="isCollapsed" />
          </div>

          <div
            v-if="hasActionSlot"
            class="better-card__action"
            :class="actionSegmentClass"
            :style="actionStyle"
          >
            <slot name="action" :collapsed="isCollapsed" />
          </div>
        </div>
      </ElCollapseItem>
    </ElCollapse>

    <template v-else>
      <div v-if="showHeader" class="better-card__header" :style="headerStyle">
        <slot name="header" :collapsed="false" :toggle="toggleCollapse">
          <div class="better-card__header-main">
            <slot name="title" :collapsed="false">
              <span v-if="title" class="better-card__title">{{ title }}</span>
            </slot>
          </div>
        </slot>

        <div v-if="showHeaderExtra" class="better-card__header-extra">
          <slot name="header-extra" :collapsed="false" :toggle="toggleCollapse" />

          <button
            v-if="closable"
            type="button"
            class="better-card__close-btn"
            aria-label="关闭"
            @click.stop="handleClose"
          >
            <ElIcon>
              <Close />
            </ElIcon>
          </button>
        </div>
      </div>

      <div v-if="showBody" class="better-card__body">
        <ElScrollbar
          v-if="contentScrollable && hasContentSlot"
          class="better-card__content-scrollbar"
          :class="contentSegmentClass"
        >
          <div class="better-card__content" :style="contentStyle">
            <slot />
          </div>
        </ElScrollbar>

        <div
          v-else-if="hasContentSlot"
          class="better-card__content"
          :class="contentSegmentClass"
          :style="contentStyle"
        >
          <slot />
        </div>

        <div
          v-if="hasFooterSlot"
          class="better-card__footer"
          :class="footerSegmentClass"
          :style="footerStyle"
        >
          <slot name="footer" :collapsed="false" />
        </div>

        <div
          v-if="hasActionSlot"
          class="better-card__action"
          :class="actionSegmentClass"
          :style="actionStyle"
        >
          <slot name="action" :collapsed="false" />
        </div>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
@use './index.scss';
</style>
