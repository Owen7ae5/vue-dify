import { mount } from '@vue/test-utils'
import { ElTooltip } from 'element-plus'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import Ellipsis from '../index.vue'

function rect(width: number, height = 20) {
  return DOMRect.fromRect({ x: 0, y: 0, width, height })
}

describe('Ellipsis', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('超出才启用 ElTooltip', async () => {
    let notify: ResizeObserverCallback = () => undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          notify = cb
        }
        observe() {
          return undefined
        }
        disconnect() {
          return undefined
        }
        unobserve() {
          return undefined
        }
      },
    )

    const wrapper = mount(Ellipsis, { slots: { default: () => '123213213' } })
    const outer = wrapper.get('.ellipsis').element
    const inner = wrapper.get('.ellipsis__inner').element
    vi.spyOn(inner, 'getBoundingClientRect').mockReturnValue(rect(240))
    vi.spyOn(outer, 'getBoundingClientRect').mockReturnValue(rect(80))
    notify([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await nextTick()

    expect(wrapper.getComponent(ElTooltip).props('disabled')).toBe(false)
    expect(outer.classList.contains('ellipsis--overflowed')).toBe(true)

    vi.spyOn(inner, 'getBoundingClientRect').mockReturnValue(rect(80))
    notify([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await nextTick()
    expect(wrapper.getComponent(ElTooltip).props('disabled')).toBe(true)
    expect(outer.classList.contains('ellipsis--overflowed')).toBe(false)
    wrapper.unmount()
  })

  it('line-clamp 超出才启用 ElTooltip，含 Chrome 把 scrollHeight 收成可视高', async () => {
    let notify: ResizeObserverCallback = () => undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          notify = cb
        }
        observe() {
          return undefined
        }
        disconnect() {
          return undefined
        }
        unobserve() {
          return undefined
        }
      },
    )

    const wrapper = mount(Ellipsis, {
      props: { lineClamp: 2 },
      slots: { default: () => '很长的节点标题'.repeat(12) },
    })
    const outer = wrapper.get('.ellipsis').element as HTMLElement
    const style = { webkitLineClamp: '2' } as CSSStyleDeclaration
    Object.defineProperty(outer, 'style', { configurable: true, get: () => style })
    vi.spyOn(outer, 'clientWidth', 'get').mockReturnValue(120)
    vi.spyOn(outer, 'clientHeight', 'get').mockReturnValue(40)
    vi.spyOn(outer, 'scrollWidth', 'get').mockReturnValue(120)
    vi.spyOn(outer, 'scrollHeight', 'get').mockImplementation(() =>
      style.webkitLineClamp === 'unset' ? 96 : 40,
    )

    notify([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await nextTick()
    expect(wrapper.getComponent(ElTooltip).props('disabled')).toBe(false)
    wrapper.unmount()
  })

  it('tooltip=false 时始终不弹出', () => {
    const wrapper = mount(Ellipsis, {
      props: { tooltip: false },
      slots: { default: () => '123213213' },
    })
    expect(wrapper.getComponent(ElTooltip).props('disabled')).toBe(true)
    wrapper.unmount()
  })
})
