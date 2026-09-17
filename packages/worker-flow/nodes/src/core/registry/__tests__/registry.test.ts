import { describe, expect, it } from 'vitest'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { defineNode } from '../define'
import { createNodeRegistry } from '../registry'
import type { AnyNodeDefinition } from '../types'

/**
 * 本文件**不 import 任何真实节点定义**，全部用 fixture。
 *
 * 这是刻意的：旧注册表是模块级单例 + 副作用式注册，测试只能对着真实的 24 个节点断言，
 * 于是「注册机制是否正确」与「某个节点配得对不对」两件事混在一起——改一个节点的配置
 * 可能让考察机制的用例变红，反之机制的缺陷也可能被真实数据的巧合掩盖。工厂化之后可以
 * 造一个只含两三个 fixture 的注册表，机制的行为被单独钉住。
 */

const PANEL = { default: { name: 'FixturePanel' } }

/** 一个进 palette、可连线、带默认数据与校验的普通节点 */
const alpha = defineNode({
  type: BlockEnum.Code,
  order: 20,
  kind: 'base',
  meta: {
    title: 'Alpha',
    description: '第一个',
    color: '#111111',
    group: 'logic',
    icon: 'Circle',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  // code_language 是字面量联合而非 string，宽化会被 NodeDataPatch<'code'> 拦下
  defaults: () => ({ code: 'print(1)', code_language: 'python3' as const }),
  outputVars: () => [{ variable: 'out', type: 'string' as never }],
  preview: (data) => ({ kind: 'text', text: data.code ?? '空' }),
  validate: (data) =>
    data.code?.trim() ? [] : [{ level: 'error', field: 'code', message: '请填写代码' }],
  panel: () => Promise.resolve(PANEL),
})

/** 一个只在 chat 模式可用、且不可作为连线起点的终点节点 */
const omega = defineNode({
  type: BlockEnum.Answer,
  order: 10,
  kind: 'base',
  meta: { title: 'Omega', description: '最后一个', color: '#222222', group: 'output' },
  rules: { inPalette: true, nextable: true, chatOnly: true, noOutgoing: true, isEnd: true },
})

/** 一个不进 palette 的容器壳节点 */
const box = defineNode({
  type: BlockEnum.Iteration,
  order: 30,
  kind: 'container',
  meta: { title: 'Box', description: '容器', color: '#333333', group: 'container' },
  rules: { nextable: true, protected: true },
})

describe('createNodeRegistry 全链路', () => {
  it('注册 → palette → 默认数据 → 连线池 → 面板 → 校验', async () => {
    const registry = createNodeRegistry([alpha, omega, box])

    // 注册：按 order 排序，而非按输入数组位置
    expect(registry.list().map((d) => d.type)).toEqual([
      BlockEnum.Answer,
      BlockEnum.Code,
      BlockEnum.Iteration,
    ])
    expect(registry.has(BlockEnum.Code)).toBe(true)
    expect(registry.has(BlockEnum.LLM)).toBe(false)

    // palette：只含 inPalette 的定义，且 meta 从定义投影而来
    expect(registry.paletteMetas().map((m) => m.type)).toEqual([BlockEnum.Answer, BlockEnum.Code])
    expect(registry.metaOf(BlockEnum.Code)?.title).toBe('Alpha')
    expect(registry.metaOf(BlockEnum.Iteration), '未进 palette 的节点没有 meta').toBeUndefined()

    // 默认数据：title 取自 meta，其余来自 defaults()
    const data = registry.defaultDataOf(BlockEnum.Code)
    expect(data).toMatchObject({
      title: 'Alpha',
      desc: '',
      type: BlockEnum.Code,
      code: 'print(1)',
      code_language: 'python3',
    })

    // 连线池：模式过滤 + noOutgoing 短路
    expect(registry.nextBlocksOf(BlockEnum.Code, { mode: AppMode.Workflow })).toEqual([
      BlockEnum.Code,
      BlockEnum.Iteration,
    ])
    expect(registry.nextBlocksOf(BlockEnum.Code, { mode: AppMode.AdvancedChat })).toEqual([
      BlockEnum.Answer,
      BlockEnum.Code,
      BlockEnum.Iteration,
    ])
    expect(registry.nextBlocksOf(BlockEnum.Answer), 'noOutgoing 的节点没有后继').toEqual([])
    expect(registry.canBeSource(BlockEnum.Answer)).toBe(false)
    expect(registry.canBeSource(BlockEnum.Code)).toBe(true)

    // 壳与规则标记
    expect(registry.kindOf(BlockEnum.Iteration)).toBe('container')
    expect(registry.isContainer(BlockEnum.Iteration)).toBe(true)
    expect(registry.kindOf(BlockEnum.LLM), '未注册的类型回落到 unknown 壳').toBe('unknown')
    expect(registry.defaultDataOf(BlockEnum.LLM)).toMatchObject({
      type: BlockEnum.Unknown,
      _unknownType: BlockEnum.LLM,
    })
    expect(registry.kindOf(BlockEnum.Unknown), 'Unknown 即使未注册也映射到 unknown 壳').toBe(
      'unknown',
    )
    expect(registry.has(BlockEnum.Unknown)).toBe(false)
    expect(registry.isProtected(BlockEnum.Iteration)).toBe(true)

    // 预览与输出变量走定义的回调
    expect(registry.previewOf(data)).toEqual({ kind: 'text', text: 'print(1)' })
    expect(registry.previewOf(registry.defaultDataOf(BlockEnum.Iteration))).toEqual({
      kind: 'none',
    })
    expect(registry.outputVarsOf(data).map((v) => v.variable)).toEqual(['out'])

    const created = registry.createOf(BlockEnum.Code, { x: 12, y: 34 }, 'code-1')
    expect(created).toMatchObject({
      id: 'code-1',
      type: BlockEnum.Code,
      position: { x: 12, y: 34 },
      data: { title: 'Alpha', code: 'print(1)' },
    })

    // 面板：注册表只交出 loader，解析由调用方负责
    const load = registry.panelLoaderOf(BlockEnum.Code)
    expect(typeof load).toBe('function')
    await expect(load?.()).resolves.toBe(PANEL)
    expect(registry.panelLoaderOf(BlockEnum.Iteration)).toBeUndefined()

    // 校验：能力位真的被调用，且缺省为空
    expect(registry.validateNode(data)).toEqual([])
    expect(registry.validateNode({ ...data, code: '   ' })).toEqual([
      { level: 'error', field: 'code', message: '请填写代码' },
    ])
    expect(
      registry.validateNode(registry.defaultDataOf(BlockEnum.Iteration)),
      '未声明 validate 的节点没有 issue',
    ).toEqual([])
  })

  it('palette 顺序由 order 决定，与输入数组顺序无关', () => {
    const forward = createNodeRegistry([alpha, omega, box])
      .paletteMetas()
      .map((m) => m.type)
    const shuffled = createNodeRegistry([box, alpha, omega])
      .paletteMetas()
      .map((m) => m.type)
    const reversed = createNodeRegistry([box, omega, alpha])
      .paletteMetas()
      .map((m) => m.type)
    expect(shuffled).toEqual(forward)
    expect(reversed).toEqual(forward)
  })

  it('重复的 type 立即抛错，而不是静默忽略', () => {
    expect(() => createNodeRegistry([alpha, alpha])).toThrow(/节点定义重复/)
  })

  /**
   * order 重复不会立刻表现为错误，但会让 palette 顺序退回依赖输入数组的位置
   * （Array#sort 稳定，同权重按输入序）——恰好是 order 要消除的那种隐式依赖。
   */
  it('重复的 order 也抛错', () => {
    const clash: AnyNodeDefinition = { ...box, type: BlockEnum.LLM, order: alpha.order }
    expect(() => createNodeRegistry([alpha, clash])).toThrow(/order 重复/)
  })

  it('两个注册表互不影响（没有模块级共享状态）', () => {
    const one = createNodeRegistry([alpha])
    const two = createNodeRegistry([omega])
    expect(one.has(BlockEnum.Code)).toBe(true)
    expect(one.has(BlockEnum.Answer)).toBe(false)
    expect(two.has(BlockEnum.Code)).toBe(false)
    expect(two.has(BlockEnum.Answer)).toBe(true)
  })

  it('前驱池排除终点节点，并遵循 prevAs 改写', () => {
    // Start 未注册时前驱池为空，因此 fixture 里补一个 Start 作为池子的根
    const start = defineNode({
      type: BlockEnum.Start,
      order: 0,
      kind: 'base',
      meta: { title: 'Start', description: '', color: '#000', group: 'output' },
      rules: { nextable: true, inner: true, noIncoming: true },
    })
    const registry = createNodeRegistry([start, alpha, omega, box])

    expect(registry.prevBlocksOf(BlockEnum.Start), 'noIncoming 的节点没有前驱').toEqual([])
    expect(registry.prevBlocksOf(BlockEnum.Code, { mode: AppMode.Workflow })).toContain(
      BlockEnum.Code,
    )
    expect(
      registry.insertableBlocksOf(BlockEnum.Start, { mode: AppMode.AdvancedChat }),
      '终点节点不可插在连线中间',
    ).not.toContain(BlockEnum.Answer)
  })
})
