import { afterEach, describe, expect, it, vi } from 'vitest'
import { readClampOverflow, readLineOverflow } from '../overflow'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mockWidth(el: HTMLElement, width: number) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width, height: 20 }),
  )
}

/** happy-dom 不实现 -webkit-line-clamp，换一个普通对象才能观察组件写入。 */
function fakeStyle(el: HTMLElement, clamp: string) {
  const style = { webkitLineClamp: clamp } as CSSStyleDeclaration
  Object.defineProperty(el, 'style', { configurable: true, get: () => style })
  return style
}

describe('readLineOverflow', () => {
  it('treats only a wider inner box as single-line truncated', () => {
    const outer = document.createElement('div')
    const inner = document.createElement('span')
    mockWidth(outer, 80)
    mockWidth(inner, 80)
    expect(readLineOverflow(outer, inner)).toBe(false)
    mockWidth(inner, 240)
    expect(readLineOverflow(outer, inner)).toBe(true)
  })

  it('compares against the outer content box, not its border box', () => {
    const outer = document.createElement('div')
    const inner = document.createElement('span')
    vi.stubGlobal('getComputedStyle', () => ({
      paddingLeft: '20px',
      paddingRight: '20px',
      borderLeftWidth: '0px',
      borderRightWidth: '0px',
    }))
    mockWidth(outer, 120)
    mockWidth(inner, 100)
    expect(readLineOverflow(outer, inner)).toBe(true)
  })
})

describe('readClampOverflow', () => {
  it('ignores boxes that have not been laid out', () => {
    const el = document.createElement('div')
    vi.spyOn(el, 'clientWidth', 'get').mockReturnValue(0)
    vi.spyOn(el, 'clientHeight', 'get').mockReturnValue(0)
    vi.spyOn(el, 'scrollWidth', 'get').mockReturnValue(0)
    vi.spyOn(el, 'scrollHeight', 'get').mockReturnValue(0)
    expect(readClampOverflow(el)).toBe(false)
  })

  it('treats horizontal overflow as clamp truncated', () => {
    const el = document.createElement('div')
    vi.spyOn(el, 'clientWidth', 'get').mockReturnValue(120)
    vi.spyOn(el, 'clientHeight', 'get').mockReturnValue(20)
    vi.spyOn(el, 'scrollWidth', 'get').mockReturnValue(240)
    vi.spyOn(el, 'scrollHeight', 'get').mockReturnValue(20)
    expect(readClampOverflow(el)).toBe(true)
  })

  it('uses unclamped height when line-clamp collapses scrollHeight', () => {
    const el = document.createElement('div')
    const style = fakeStyle(el, '2')
    vi.spyOn(el, 'clientWidth', 'get').mockReturnValue(120)
    vi.spyOn(el, 'clientHeight', 'get').mockReturnValue(40)
    vi.spyOn(el, 'scrollWidth', 'get').mockReturnValue(120)
    vi.spyOn(el, 'scrollHeight', 'get').mockImplementation(() =>
      style.webkitLineClamp === 'unset' ? 96 : 40,
    )
    expect(readClampOverflow(el)).toBe(true)
    expect(style.webkitLineClamp).toBe('2')
  })

  it('ignores 1px scrollHeight jitter that is not real clamp truncation', () => {
    const el = document.createElement('div')
    vi.spyOn(el, 'clientWidth', 'get').mockReturnValue(120)
    vi.spyOn(el, 'clientHeight', 'get').mockReturnValue(40)
    vi.spyOn(el, 'scrollWidth', 'get').mockReturnValue(120)
    vi.spyOn(el, 'scrollHeight', 'get').mockReturnValue(41)
    expect(readClampOverflow(el)).toBe(false)
  })
})
