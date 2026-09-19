---
description: Prefer any matching VueUse hook over hand-rolled browser or Vue utilities
globs: **/*.{ts,vue}
alwaysApply: true
---

# VueUse 优先

`@vueuse/core` 已是依赖。浏览器 API、Vue 侦听/生命周期、防抖节流、元素尺寸、剪贴板、快捷键、在线状态等，**先在 VueUse 找对口 hook**，再考虑手写。仓库里已有 `watchDebounced`、`useDebounceFn`、`useThrottleFn`、`useTimeoutFn`、`useEventListener`、`tryOnScopeDispose`——同一类需求复用它们，不要另起一套。不确定用哪个时查 VueUse 文档（Context7），不要凭记忆发明 API。

选 hook 看语义，不看名字像不像：

- 停手再跑 → `watchDebounced` / `useDebounceFn`（要立刻落盘用后者的 `flush` / `cancel`）
- 连续跟上 → `useThrottleFn`
- 重置型延迟 → `useTimeoutFn(cb, ms, { immediate: false })` + `start()`（默认 `immediate: true` 会立刻开跑；`start()` 会取消上一次）
- DOM / window 事件 → `useEventListener`
- scope 清理 → `tryOnScopeDispose`
- 其余（`useResizeObserver`、`useClipboard`、`useVModel`、`useLocalStorage`、`onClickOutside` 等）同样优先于手写等价物

不要为了「统一」硬套：

- 没人读 `ready` 时不要用 `useTimeout`（用 `useTimeoutFn`）
- `Date.now()` 瞬时取样、`performance.now()` 打点不要换成 `useNow` / `useTimestamp`（那是常驻时钟）
- `setTimeout(0)` 让出宏任务、`wait()` / 测试 `sleep` 要 Promise：继续原生
- 跟帧用 `requestAnimationFrame`，不要用 timer hook 冒充

```ts
// BAD：VueUse 已有对口仍手写
el.addEventListener('pointerdown', onDown)
onUnmounted(() => el.removeEventListener('pointerdown', onDown))

// GOOD
useEventListener(el, 'pointerdown', onDown)
```
