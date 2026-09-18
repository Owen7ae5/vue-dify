export type EllipsisExpandTrigger = 'click'

export type EllipsisTooltipOptions = {
  placement?:
    | 'top'
    | 'top-start'
    | 'top-end'
    | 'bottom'
    | 'bottom-start'
    | 'bottom-end'
    | 'left'
    | 'left-start'
    | 'left-end'
    | 'right'
    | 'right-start'
    | 'right-end'
  showAfter?: number
  popperStyle?: Record<string, string>
}

/** scroll* / client* 系列 API 只返回整数，1px 以内按舍入噪声处理。 */
const SCROLL_TOLERANCE_PX = 1

/** border-box 的小数宽减掉 border / padding，得到内容宽。 */
function contentBoxWidth(el: HTMLElement) {
  const style = getComputedStyle(el)
  const px = (value: string) => parseFloat(value) || 0
  return (
    el.getBoundingClientRect().width -
    px(style.paddingLeft) -
    px(style.paddingRight) -
    px(style.borderLeftWidth) -
    px(style.borderRightWidth)
  )
}

/** 单行：内层内容宽大于外层内容宽才算超出（两边都是小数宽，和浏览器判定一致）。 */
export function readLineOverflow(outer: HTMLElement, inner: HTMLElement) {
  return inner.getBoundingClientRect().width > contentBoxWidth(outer)
}

/**
 * Chrome 会把 `-webkit-line-clamp` 元素的 scrollHeight 收成可视高度，直接比会漏检。
 * 同步摘掉 clamp 量一次真实内容高度再恢复：同一帧内完成不会闪烁，也比克隆节点准
 * ——克隆按整数宽度换行，位置和真实排版可能不一样。
 */
export function readClampOverflow(el: HTMLElement) {
  if (el.clientWidth < 1 || el.clientHeight < 1) return false
  if (el.scrollWidth - el.clientWidth > SCROLL_TOLERANCE_PX) return true
  const visible = el.clientHeight
  const prev = el.style.webkitLineClamp
  el.style.webkitLineClamp = 'unset'
  const overflowed = el.scrollHeight - visible > SCROLL_TOLERANCE_PX
  el.style.webkitLineClamp = prev
  return overflowed
}

export function tooltipOptions(tooltip: boolean | EllipsisTooltipOptions): EllipsisTooltipOptions {
  return typeof tooltip === 'object' ? tooltip : {}
}
