<script setup lang="ts">
import { GripHorizontal } from '@lucide/vue'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { clearHostLogs, hostLogs } from '../lib/report'

const OPEN_KEY = 'wf-host-log-open'
const HEIGHT_KEY = 'wf-host-log-h'
const DEFAULT_H = 300
const MIN_H = 300

function readOpen() {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(OPEN_KEY) !== '0'
  } catch {
    return true
  }
}

function readHeight() {
  if (typeof window === 'undefined') return DEFAULT_H
  try {
    const raw = Number(window.localStorage.getItem(HEIGHT_KEY))
    return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_H
  } catch {
    return DEFAULT_H
  }
}

const open = ref(readOpen())
const height = ref(readHeight())
const bodyRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const count = computed(() => hostLogs.value.length)

watch(open, (next) => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(OPEN_KEY, next ? '1' : '0')
  } catch {
    /* ignore quota / private mode */
  }
})

watch(
  hostLogs,
  async () => {
    if (!open.value) return
    await nextTick()
    const el = bodyRef.value
    if (el) el.scrollTop = el.scrollHeight
  },
  { flush: 'post' },
)

function formatTime(at: number) {
  return new Date(at).toTimeString().slice(0, 8)
}

function setOpen(next: boolean) {
  open.value = next
}

function maxHeight(rect?: DOMRect) {
  const bottom =
    rect?.bottom ?? (typeof window === 'undefined' ? DEFAULT_H : window.innerHeight - 16)
  return Math.max(MIN_H, bottom - 66)
}

function clampHeight() {
  height.value = Math.min(
    maxHeight(panelRef.value?.getBoundingClientRect()),
    Math.max(MIN_H, height.value),
  )
}

function persistHeight() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(HEIGHT_KEY, String(Math.round(height.value)))
  } catch {
    /* ignore quota / private mode */
  }
}

function onResizeHeight(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  event.stopPropagation()
  const panel = panelRef.value
  if (!panel) return
  const startY = event.clientY
  const startH = panel.getBoundingClientRect().height
  const cap = maxHeight(panel.getBoundingClientRect())
  const handle = (event.currentTarget ?? event.target) as HTMLElement
  if (!(handle instanceof HTMLElement)) return
  try {
    handle.setPointerCapture(event.pointerId)
  } catch {
    /* 合成 pointer / 无 capture 目标时仍走 move 监听 */
  }

  function move(next: PointerEvent) {
    height.value = Math.min(cap, Math.max(MIN_H, startH + startY - next.clientY))
  }

  function stop(next: PointerEvent) {
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', stop)
    handle.removeEventListener('pointercancel', stop)
    try {
      if (handle.hasPointerCapture(next.pointerId)) handle.releasePointerCapture(next.pointerId)
    } catch {
      /* ignore */
    }
    persistHeight()
  }

  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', stop)
  handle.addEventListener('pointercancel', stop)
}

onMounted(() => {
  clampHeight()
  window.addEventListener('resize', clampHeight)
})

onUnmounted(() => {
  window.removeEventListener('resize', clampHeight)
})
</script>

<template>
  <aside class="host-log" aria-label="宿主错误日志">
    <button
      v-if="!open"
      type="button"
      class="host-log__tab"
      :aria-expanded="false"
      aria-controls="host-log-panel"
      @click="setOpen(true)"
    >
      <span class="host-log__lamp" aria-hidden="true" />
      ERR.LOG
      <span class="host-log__count">{{ count }}</span>
    </button>

    <section
      v-else
      id="host-log-panel"
      ref="panelRef"
      class="host-log__panel"
      role="log"
      aria-live="polite"
      :style="{ height: `${height}px` }"
    >
      <button
        type="button"
        class="host-log__grip"
        aria-label="拖拽调整高度"
        @pointerdown="onResizeHeight"
      >
        <GripHorizontal :size="16" :stroke-width="2" aria-hidden="true" />
      </button>
      <header class="host-log__bar">
        <span class="host-log__title">
          <span class="host-log__lamp" aria-hidden="true" />
          ERR.LOG
        </span>
        <span class="host-log__meta">{{ count }} faults</span>
        <button type="button" class="host-log__cmd" :disabled="!count" @click="clearHostLogs">
          清除
        </button>
        <button type="button" class="host-log__cmd" aria-expanded="true" @click="setOpen(false)">
          隐藏
        </button>
      </header>
      <div ref="bodyRef" class="host-log__body">
        <p v-if="!count" class="host-log__empty">
          waiting for faults<span class="host-log__cursor" aria-hidden="true" />
        </p>
        <ol v-else class="host-log__list">
          <li v-for="entry in hostLogs" :key="entry.id" class="host-log__row">
            <time :datetime="new Date(entry.at).toISOString()">{{ formatTime(entry.at) }}</time>
            <code>{{ entry.name }}</code>
            <span>{{ entry.message }}</span>
          </li>
        </ol>
      </div>
    </section>
  </aside>
</template>

<style lang="scss" scoped>
.host-log {
  --hack-bg: rgb(9 33 13 / 90%);
  --hack-fg: #8dffa1;
  --hack-dim: #3f6f48;
  --hack-line: #14331c;
  --hack-glow: rgb(80 255 120 / 16%);
  position: absolute;
  left: 50%;
  bottom: 0;
  z-index: 30;
  transform: translateX(-50%);
  font-family: ui-monospace, 'SF Mono', 'Cascadia Code', Menlo, Consolas, monospace;
  color: var(--hack-fg);
  text-shadow: 0 0 8px var(--hack-glow);

  &__lamp {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--hack-fg);
    box-shadow: 0 0 8px var(--hack-fg);
  }

  &__tab,
  &__panel {
    border: 1px solid var(--hack-line);
    background: var(--hack-bg);
    max-height: 50vh;
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 70%),
      0 12px 32px rgb(0 0 0 / 45%),
      0 0 24px var(--hack-glow);
  }

  &__tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 28px;
    padding: 0 10px;
    color: inherit;
    font: inherit;
    font-size: 11px;
    letter-spacing: 0.12em;
    cursor: pointer;
  }

  &__count {
    color: var(--hack-dim);
    letter-spacing: 0;
  }

  &__panel {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 800px;
    overflow: hidden;

    &::after {
      content: '';
      pointer-events: none;
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(to bottom, transparent 0 2px, rgb(0 0 0 / 18%) 2px 3px);
      opacity: 0.45;
    }
  }

  &__grip {
    position: relative;
    z-index: 2;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 18px;
    padding: 0;
    border: 0;
    border-bottom: 1px solid var(--hack-line);
    background: transparent;
    color: var(--hack-fg);
    appearance: none;
    cursor: ns-resize;
    touch-action: none;

    &:hover {
      background: rgb(141 255 161 / 8%);
    }
  }

  &__bar {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 28px;
    padding: 0 8px 0 10px;
    border-bottom: 1px solid var(--hack-line);
    font-size: 11px;
    letter-spacing: 0.1em;
  }

  &__title {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  &__meta {
    margin-right: auto;
    color: var(--hack-dim);
    letter-spacing: 0;
  }

  &__cmd {
    height: 20px;
    padding: 0 6px;
    border: 1px solid var(--hack-line);
    background: transparent;
    color: var(--hack-fg);
    font: inherit;
    font-size: 11px;
    letter-spacing: 0.08em;
    cursor: pointer;

    &:disabled {
      color: var(--hack-dim);
      cursor: default;
    }

    &:not(:disabled):hover {
      background: rgb(141 255 161 / 8%);
    }
  }

  &__body {
    position: relative;
    z-index: 1;
    flex: 1;
    min-height: 0;
    padding: 8px 10px 10px;
    overflow: auto;
    font-size: 12px;
    line-height: 18px;
  }

  &__empty {
    margin: 0;
    color: var(--hack-dim);
  }

  &__cursor {
    display: inline-block;
    width: 0.55ch;
    height: 1em;
    margin-left: 2px;
    vertical-align: -2px;
    background: var(--hack-fg);
    animation: host-log-blink 1.1s steps(1) infinite;
  }

  &__list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__row {
    display: grid;
    grid-template-columns: 64px 92px 1fr;
    gap: 8px;
    padding: 3px 0;
    border-bottom: 1px solid rgb(20 51 28 / 70%);

    time {
      color: var(--hack-dim);
    }

    code {
      overflow: hidden;
      color: var(--hack-fg);
      font: inherit;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    span {
      overflow: hidden;
      color: #ff8a8a;
    }
  }
}

@keyframes host-log-blink {
  50% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .host-log__cursor {
    animation: none;
  }
}
</style>
