<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useSlots, watch } from 'vue'
import { ElIcon } from 'element-plus'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import { useProvideBetterTabs } from './context'
import type { BetterTabName, BetterTabsEmits, BetterTabsProps } from './index.type'

const props = withDefaults(defineProps<Omit<BetterTabsProps, 'modelValue'>>(), {
  mode: 'line',
  size: 'medium',
  type: 'primary',
  justifyContent: 'start',
  trigger: 'click',
  showScrollButton: true,
  border: false,
})

const emit = defineEmits<BetterTabsEmits>()

defineOptions({ name: 'BetterTabs' })

const slots = useSlots()

const modelValue = defineModel<BetterTabName>('modelValue')
const names = ref<BetterTabName[]>([])
const pending = ref(false)
const wrapRef = ref<HTMLElement | null>(null)
const scrollRef = ref<HTMLElement | null>(null)
const navRef = ref<HTMLElement | null>(null)
const showScrollArrows = ref(false)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)
const barStyle = ref({ width: '0px', transform: 'translateX(0px)' })
const barAnimating = ref(false)
const BAR_TRANSITION_MS = 300
let skipBarAnimation = false
let barAnimateTimer = 0

function muteBarAnimation() {
  skipBarAnimation = true
  void nextTick(() => {
    skipBarAnimation = false
  })
}

function playBarTransition() {
  barAnimating.value = true
  window.clearTimeout(barAnimateTimer)
  barAnimateTimer = window.setTimeout(() => {
    barAnimating.value = false
    barAnimateTimer = 0
  }, BAR_TRANSITION_MS)
}

if (modelValue.value == null && props.defaultValue != null) {
  modelValue.value = props.defaultValue
}

const mode = computed(() => props.mode)
const size = computed(() => props.size)
const trigger = computed(() => props.trigger)
const type = computed(() => props.type)
const color = computed(() => props.color)
const tabClass = computed(() => props.tabClass)
const tabStyle = computed(() => props.tabStyle)
const navJustifyStyle = computed(() => ({
  justifyContent: props.justifyContent,
}))

function register(name: BetterTabName) {
  if (!names.value.includes(name)) {
    names.value.push(name)
  }
  if (modelValue.value == null) {
    muteBarAnimation()
    modelValue.value = name
  }
  notifyLayout()
}

function unregister(name: BetterTabName) {
  names.value = names.value.filter((item) => item !== name)
  if (modelValue.value === name) {
    muteBarAnimation()
    modelValue.value = names.value[0]
  }
  notifyLayout()
}

async function select(name: BetterTabName) {
  if (pending.value || name === modelValue.value) return

  const oldName = modelValue.value
  if (props.beforeLeave) {
    pending.value = true
    try {
      const allowed = await props.beforeLeave(name, oldName)
      if (!allowed) return
    } catch {
      return
    } finally {
      pending.value = false
    }
  }

  modelValue.value = name
  emit('change', name)
}

function updateScrollState() {
  const wrap = wrapRef.value
  const nav = navRef.value
  const scroller = scrollRef.value
  if (!wrap || !nav || !scroller) return

  // 用整栏宽度判断是否溢出，避免按钮占位后 clientWidth 变小导致显隐抖动
  const overflow = nav.scrollWidth > wrap.clientWidth + 1
  const nextShow = props.showScrollButton && overflow
  const showChanged = nextShow !== showScrollArrows.value
  showScrollArrows.value = nextShow
  canScrollLeft.value = nextShow && scroller.scrollLeft > 0.5
  canScrollRight.value =
    nextShow && scroller.scrollLeft < scroller.scrollWidth - scroller.clientWidth - 0.5

  if (showChanged) {
    void nextTick(() => {
      updateScrollState()
      updateActiveBar()
    })
  }
}

function updateActiveBar() {
  const nav = navRef.value
  if (!nav || mode.value !== 'line') {
    barStyle.value = { width: '0px', transform: 'translateX(0px)' }
    return
  }

  const active = nav.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  if (!active) {
    barStyle.value = { width: '0px', transform: 'translateX(0px)' }
    return
  }

  const navRect = nav.getBoundingClientRect()
  const tabRect = active.getBoundingClientRect()
  barStyle.value = {
    width: `${tabRect.width}px`,
    transform: `translateX(${tabRect.left - navRect.left}px)`,
  }
}

function scrollActiveIntoView() {
  const scroller = scrollRef.value
  const nav = navRef.value
  if (!scroller || !nav) return
  const active = nav.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  if (!active) return

  const scrollerRect = scroller.getBoundingClientRect()
  const tabRect = active.getBoundingClientRect()
  if (tabRect.left < scrollerRect.left) {
    scroller.scrollBy({ left: tabRect.left - scrollerRect.left - 8, behavior: 'smooth' })
  } else if (tabRect.right > scrollerRect.right) {
    scroller.scrollBy({ left: tabRect.right - scrollerRect.right + 8, behavior: 'smooth' })
  }
}

function notifyLayout() {
  void nextTick(() => {
    requestAnimationFrame(() => {
      updateScrollState()
      updateActiveBar()
      scrollActiveIntoView()
    })
  })
}

function scrollBy(direction: 'left' | 'right') {
  const el = scrollRef.value
  if (!el) return
  if (direction === 'left' && !canScrollLeft.value) return
  if (direction === 'right' && !canScrollRight.value) return
  const distance = el.clientWidth * 0.75
  el.scrollBy({
    left: direction === 'left' ? -distance : distance,
    behavior: 'smooth',
  })
}

function onNavKeydown(event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return

  const nav = event.currentTarget
  if (!(nav instanceof HTMLElement)) return

  const tabs = Array.from(nav.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])'))
  if (!tabs.length) return

  const current = document.activeElement
  let index = current instanceof HTMLElement ? tabs.indexOf(current) : -1
  if (index < 0) {
    index = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true')
  }
  if (index < 0) index = 0

  let next = index
  if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
  if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
  if (event.key === 'Home') next = 0
  if (event.key === 'End') next = tabs.length - 1
  const nextTab = tabs.at(next)
  if (nextTab == null || next === index) return

  event.preventDefault()
  nextTab.click()
  nextTab.focus()
}

useProvideBetterTabs({
  modelValue: computed(() => modelValue.value),
  mode,
  size,
  trigger,
  type,
  color,
  tabClass,
  tabStyle,
  select: (name) => {
    void select(name)
  },
  register,
  unregister,
  notifyLayout,
})

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  notifyLayout()
  const el = scrollRef.value
  if (!el) return
  el.addEventListener('scroll', updateScrollState, { passive: true })
  resizeObserver = new ResizeObserver(() => {
    updateScrollState()
    updateActiveBar()
  })
  resizeObserver.observe(el)
  if (wrapRef.value) resizeObserver.observe(wrapRef.value)
  if (navRef.value) resizeObserver.observe(navRef.value)
})

onBeforeUnmount(() => {
  const el = scrollRef.value
  if (el) {
    el.removeEventListener('scroll', updateScrollState)
  }
  resizeObserver?.disconnect()
  resizeObserver = null
  window.clearTimeout(barAnimateTimer)
})

watch(
  () => [modelValue.value, mode.value, props.showScrollButton, names.value.length] as const,
  ([name], [oldName]) => {
    // 仅手动 / v-model 真正换 tab 时开动画；初次赋值、注册卸载、测量都不播
    if (!skipBarAnimation && oldName != null && name != null && name !== oldName) {
      playBarTransition()
    }
    notifyLayout()
  },
)
</script>

<template>
  <div
    class="better-tabs"
    :class="[`better-tabs--${mode}`, `better-tabs--${size}`, { 'is-border': border }]"
  >
    <div class="better-tabs__bar">
      <div v-if="slots.prefix" class="better-tabs__prefix">
        <slot name="prefix" />
      </div>
      <div
        ref="wrapRef"
        class="better-tabs__nav-wrap"
        :class="{ 'is-scrollable': showScrollArrows }"
      >
        <button
          v-if="showScrollArrows"
          type="button"
          class="better-tabs__arrow better-tabs__arrow--left"
          :class="{ 'is-shadow': canScrollLeft }"
          aria-label="上一页"
          :disabled="!canScrollLeft"
          @click="scrollBy('left')"
        >
          <ElIcon><ArrowLeft /></ElIcon>
        </button>
        <div ref="scrollRef" class="better-tabs__nav-scroll">
          <div
            ref="navRef"
            class="better-tabs__nav"
            role="tablist"
            :style="navJustifyStyle"
            @keydown="onNavKeydown"
          >
            <slot />
            <div
              v-if="mode === 'line'"
              class="better-tabs__active-bar"
              :class="{ 'is-animating': barAnimating }"
              :style="barStyle"
            />
          </div>
        </div>
        <button
          v-if="showScrollArrows"
          type="button"
          class="better-tabs__arrow better-tabs__arrow--right"
          :class="{ 'is-shadow': canScrollRight }"
          aria-label="下一页"
          :disabled="!canScrollRight"
          @click="scrollBy('right')"
        >
          <ElIcon><ArrowRight /></ElIcon>
        </button>
      </div>
      <div v-if="slots.suffix" class="better-tabs__suffix">
        <slot name="suffix" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './index.scss';
</style>
