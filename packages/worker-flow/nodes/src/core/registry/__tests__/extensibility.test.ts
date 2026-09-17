import { describe, expect, it } from 'vitest'
import {
  bindNodeRules,
  getAvailableNextBlocks,
  getDefaultNodeData,
  getNodeOutputVars,
  getPaletteBlocks,
  validateNodeData,
} from '@mg/worker-flow-core/domain/node-rules'
import { createNodeRulesAdapter } from '@mg/worker-flow-nodes/core/registry/index'
import {
  fixtureAlpha,
  fixtureOmega,
  fixturePanel,
} from '@mg/worker-flow-core/test/fixtures/nodes'
import { fixtureRegistry } from './fixtures'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'

/**
 * 01 分册验收标准 1：用 fixture 走完「注册 → palette → 默认数据 → 连线池 →
 * 面板 → 校验」，且本文件不 import 任何真实节点定义。
 *
 * 与 `registry.test.ts` 的差别：那边直接打注册表方法；这里走 domain 适配器，
 * 证明一份自定义注册表能替换生产 24 节点，被 `getDefaultNodeData` 等访问器消费。
 */
describe('fixture 节点扩展性闭环', () => {
  it('注册 → palette → 默认数据 → 连线池 → 面板 → 校验', async () => {
    const registry = fixtureRegistry([fixtureAlpha, fixtureOmega])
    bindNodeRules(createNodeRulesAdapter(registry))

    expect(registry.paletteMetas().map((m) => m.type)).toEqual([BlockEnum.Answer, BlockEnum.Code])
    expect(getPaletteBlocks(AppMode.Workflow)).toEqual([BlockEnum.Code])
    expect(getPaletteBlocks(AppMode.AdvancedChat)).toEqual([BlockEnum.Answer, BlockEnum.Code])

    const data = getDefaultNodeData(BlockEnum.Code)
    expect(data).toMatchObject({
      title: 'Alpha',
      type: BlockEnum.Code,
      code: 'print(1)',
      code_language: 'python3',
    })
    expect(getNodeOutputVars(data).map((v) => v.variable)).toEqual(['out'])

    expect(getAvailableNextBlocks(BlockEnum.Code, { mode: AppMode.Workflow })).toEqual([
      BlockEnum.Code,
    ])
    expect(getAvailableNextBlocks(BlockEnum.Answer)).toEqual([])

    const load = registry.panelLoaderOf(BlockEnum.Code)
    await expect(load?.()).resolves.toBe(fixturePanel)
    expect(registry.validateNode(data)).toEqual([])
    expect(validateNodeData(data)).toEqual([])
    expect(registry.validateNode({ ...data, code: '   ' })).toEqual([
      { level: 'error', field: 'code', message: '请填写代码' },
    ])
    expect(validateNodeData({ ...data, code: '   ' })).toEqual([
      { level: 'error', field: 'code', message: '请填写代码' },
    ])
  })
})
