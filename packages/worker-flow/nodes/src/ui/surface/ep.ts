import type { PopoverBox } from '@mg/worker-flow-core/domain/chrome'

/** 传送浮层自带 token；暗色跟本树 theme，不吃 `html.dark`。 */
export function layerPopperClass(isDark: boolean) {
  return isDark ? 'wf-layer-popper dark' : 'wf-layer-popper'
}

export function virtualTrigger(
  box: Pick<PopoverBox, 'x' | 'y'> & Partial<Pick<PopoverBox, 'width' | 'height'>>,
) {
  return {
    getBoundingClientRect: () =>
      DOMRect.fromRect({
        x: box.x,
        y: box.y,
        width: box.width ?? 0,
        height: box.height ?? 0,
      }),
  }
}

/**
 * ElPopover 不会把 `@update:visible` 传给内部 Tooltip。
 * 必须把 handler 当作 `onUpdate:visible` prop 传进去，点外侧才能关。
 */
export function popoverVisible(visible: boolean, onVisible: (open: boolean) => void) {
  return {
    visible,
    'onUpdate:visible': onVisible,
  }
}
