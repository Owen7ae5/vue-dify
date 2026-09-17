import { describe, expect, it } from 'vitest'
import { bindNodeRules, getDefaultNodeData } from '@mg/worker-flow-core/domain/node-rules'
import { createStubNodeRules } from '@mg/worker-flow-core/test/fixtures/node-rules.stub'
import { fixtureAlpha, fixtureOmega } from '@mg/worker-flow-core/test/fixtures/nodes'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

/**
 * 05 分册验收标准 7：两个 fixture 注册表互不干扰；绑到 domain 的覆盖被
 * setup-logic.ts 的 beforeEach 冲掉，不泄漏到下一个用例。
 */
describe('测试隔离', () => {
  it('两个 fixture 规则集没有模块级共享状态', () => {
    const one = createStubNodeRules([fixtureAlpha])
    const two = createStubNodeRules([fixtureOmega])
    expect(one.hasRegisteredType(BlockEnum.Code)).toBe(true)
    expect(one.hasRegisteredType(BlockEnum.Answer)).toBe(false)
    expect(two.hasRegisteredType(BlockEnum.Code)).toBe(false)
    expect(two.hasRegisteredType(BlockEnum.Answer)).toBe(true)
  })

  it('同一文件里先后绑定两份规则集，后一次完全覆盖前一次', () => {
    bindNodeRules(createStubNodeRules([fixtureAlpha]))
    expect(getDefaultNodeData(BlockEnum.Code).title).toBe('Alpha')
    expect(getDefaultNodeData(BlockEnum.LLM)).toMatchObject({
      type: BlockEnum.Unknown,
      _unknownType: BlockEnum.LLM,
    })

    bindNodeRules(createStubNodeRules([fixtureOmega]))
    expect(getDefaultNodeData(BlockEnum.Answer).title).toBe('Omega')
    expect(getDefaultNodeData(BlockEnum.Code)).toMatchObject({
      type: BlockEnum.Unknown,
      _unknownType: BlockEnum.Code,
    })
    expect(getDefaultNodeData(BlockEnum.LLM)).toMatchObject({
      type: BlockEnum.Unknown,
      _unknownType: BlockEnum.LLM,
    })
  })

  it('本用例把规则换成只有 Alpha', () => {
    bindNodeRules(createStubNodeRules([fixtureAlpha]))
    expect(getDefaultNodeData(BlockEnum.LLM)).toMatchObject({
      type: BlockEnum.Unknown,
      _unknownType: BlockEnum.LLM,
    })
  })

  it('下一个用例仍是生产 24 节点（setup-logic beforeEach 已恢复）', () => {
    expect(getDefaultNodeData(BlockEnum.LLM).title).toBe('LLM')
  })
})
