import { describe, expect, it } from 'vitest'
import {
  isClampOverflowed,
  isLineOverflowed,
  measureClampOverflow,
  tooltipOptions,
} from '../overflow'

describe('ellipsis overflow', () => {
  it('treats only a wider inner box as single-line truncated', () => {
    expect(isLineOverflowed(80, 80)).toBe(false)
    expect(isLineOverflowed(81, 80)).toBe(false) // 1px 抖动
    expect(isLineOverflowed(80, 120)).toBe(false)
    expect(isLineOverflowed(240, 120)).toBe(true)
  })

  it('treats only a taller scrollHeight as clamp truncated', () => {
    expect(isClampOverflowed(40, 40)).toBe(false)
    expect(isClampOverflowed(41, 40)).toBe(false) // line-clamp 常见 1px 假阳性
    expect(isClampOverflowed(40, 80)).toBe(false)
    expect(isClampOverflowed(96, 40)).toBe(true)
  })

  it('uses unclamped height when line-clamp collapses scrollHeight', () => {
    const collapsed = {
      scrollHeight: 40,
      offsetHeight: 40,
      scrollWidth: 120,
      offsetWidth: 120,
    }
    expect(measureClampOverflow(collapsed, 40)).toBe(false)
    expect(measureClampOverflow(collapsed, 96)).toBe(true)
    expect(measureClampOverflow({ ...collapsed, scrollHeight: 96 }, 96)).toBe(true)
  })

  it('treats horizontal overflow as clamp truncated', () => {
    expect(
      measureClampOverflow(
        { scrollHeight: 20, offsetHeight: 20, scrollWidth: 240, offsetWidth: 120 },
        20,
      ),
    ).toBe(true)
  })

  it('ignores 1px scrollHeight jitter that is not real clamp truncation', () => {
    expect(
      measureClampOverflow(
        { scrollHeight: 21, offsetHeight: 20, scrollWidth: 182, offsetWidth: 182 },
        21,
      ),
    ).toBe(false)
  })

  it('ignores boxes that have not been laid out', () => {
    expect(
      measureClampOverflow(
        { scrollHeight: 0, offsetHeight: 0, scrollWidth: 0, offsetWidth: 0 },
        96,
      ),
    ).toBe(false)
  })

  it('reads tooltip object options and ignores boolean true', () => {
    expect(tooltipOptions(true)).toEqual({})
    expect(tooltipOptions(false)).toEqual({})
    expect(tooltipOptions({ placement: 'bottom', showAfter: 0 })).toEqual({
      placement: 'bottom',
      showAfter: 0,
    })
  })
})
