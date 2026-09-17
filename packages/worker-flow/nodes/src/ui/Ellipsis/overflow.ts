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

/** line-clamp / 字体度量常有 1px 抖动，差这么多不算真溢出。 */
const OVERFLOW_TOLERANCE_PX = 1

function exceeds(content: number, visible: number) {
  return content - visible > OVERFLOW_TOLERANCE_PX
}

/** 单行：内层内容宽大于外层可视宽才算超出（对齐 Naive Ellipsis）。 */
export function isLineOverflowed(innerWidth: number, outerWidth: number) {
  return exceeds(innerWidth, outerWidth)
}

/** 多行：scrollHeight 明显大于 offsetHeight 才算超出。 */
export function isClampOverflowed(scrollHeight: number, offsetHeight: number) {
  return exceeds(scrollHeight, offsetHeight)
}

export type ClampBox = {
  scrollHeight: number
  offsetHeight: number
  scrollWidth: number
  offsetWidth: number
}

/**
 * Chrome 会把 `-webkit-line-clamp` 元素的 scrollHeight 收成可视高度，
 * 只比可见盒子会漏检。快路径不够时再用未截断高度比一次。
 */
export function measureClampOverflow(visible: ClampBox, unclampedScrollHeight: number) {
  if (visible.offsetWidth < 1 || visible.offsetHeight < 1) return false
  if (exceeds(visible.scrollWidth, visible.offsetWidth)) return true
  return (
    isClampOverflowed(visible.scrollHeight, visible.offsetHeight) ||
    isClampOverflowed(unclampedScrollHeight, visible.offsetHeight)
  )
}

/** 拷一份去掉 line-clamp 的节点，量真实内容高度。 */
export function unclampedScrollHeight(el: HTMLElement): number {
  const parent = el.parentElement
  if (!parent) return el.scrollHeight
  const clone = el.cloneNode(true) as HTMLElement
  clone.removeAttribute('id')
  clone.setAttribute('aria-hidden', 'true')
  clone.style.position = 'absolute'
  clone.style.left = '0'
  clone.style.top = '0'
  clone.style.visibility = 'hidden'
  clone.style.pointerEvents = 'none'
  clone.style.setProperty('height', 'auto')
  clone.style.setProperty('max-height', 'none')
  clone.style.overflow = 'visible'
  clone.style.webkitLineClamp = 'unset'
  clone.style.setProperty('line-clamp', 'unset')
  clone.style.setProperty('width', `${el.offsetWidth}px`)
  parent.appendChild(clone)
  const height = clone.scrollHeight
  clone.remove()
  return height
}

export function readClampOverflow(el: HTMLElement): boolean {
  if (measureClampOverflow(el, el.scrollHeight)) return true
  return measureClampOverflow(el, unclampedScrollHeight(el))
}

export function tooltipOptions(tooltip: boolean | EllipsisTooltipOptions): EllipsisTooltipOptions {
  return typeof tooltip === 'object' ? tooltip : {}
}
