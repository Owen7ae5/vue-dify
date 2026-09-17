import { describe, expect, it } from 'vitest'
import { assertPresent, mustGet } from '@mg/worker-flow-core/domain/invariant'

describe('assertPresent', () => {
  it('原样返回存在的值', () => {
    expect(assertPresent('a', '值')).toBe('a')
    expect(assertPresent(0, '值')).toBe(0)
  })

  it('保留 falsy 但存在的值，不把它们当作缺失', () => {
    expect(assertPresent(0, '值')).toBe(0)
    expect(assertPresent('', '值')).toBe('')
    expect(assertPresent(false, '值')).toBe(false)
  })

  it('对 null 与 undefined 抛出带上下文的错误', () => {
    expect(() => assertPresent(null, '布局盒子')).toThrow('布局盒子')
    expect(() => assertPresent(undefined, '布局盒子')).toThrow('布局盒子')
  })
})

describe('mustGet', () => {
  it('返回命中的表项', () => {
    const map = new Map([['a', 1]])
    expect(mustGet(map, 'a', '计数')).toBe(1)
  })

  it('未命中时把 key 带进错误信息，便于定位', () => {
    const map = new Map<string, number>()
    expect(() => mustGet(map, 'missing', '计数')).toThrow('key=missing')
  })
})
