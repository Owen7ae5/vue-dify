import { describe, expect, it } from 'vitest'
import { anyReplaced } from '@mg/worker-flow-core/utils/array'

describe('anyReplaced', () => {
  it('原样返回的映射视为无变更', () => {
    const before = [{ id: 'a' }, { id: 'b' }]
    const after = before.map((item) => item)
    expect(anyReplaced(before, after)).toBe(false)
  })

  it('任一项换了引用即视为有变更', () => {
    const before = [{ id: 'a' }, { id: 'b' }]
    const after = before.map((item) => (item.id === 'b' ? { ...item } : item))
    expect(anyReplaced(before, after)).toBe(true)
  })

  it('按引用而非按值比较：内容相同但引用不同算变更', () => {
    const before = [{ id: 'a' }]
    expect(anyReplaced(before, [{ id: 'a' }])).toBe(true)
  })

  it('空数组无变更', () => {
    expect(anyReplaced([], [])).toBe(false)
  })
})
