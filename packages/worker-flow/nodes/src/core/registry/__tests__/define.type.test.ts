import { describe, expectTypeOf, it } from 'vitest'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { NodeByType } from '@mg/worker-flow-core/types/workflow'
import { defineNode } from '../define'
import type { AnyNodeDefinition, NodeDefinition } from '../types'

/**
 * 纯类型契约测试。它守的是 Phase 2 单项收益最大的一处改动：`defineNode` 的回调入参
 * 由 `type` 字段推导。旧契约统一收 `AnyNodePatch`（全字段并集），LLM 的 `preview`
 * 里读 IfElse 的 `cases` 也能通过编译。
 *
 * 每条用例同时给出正反两面：正面用 `expectTypeOf` 断言本类型的字段可见，反面用
 * `@ts-expect-error` 断言别的类型的字段不可见。后者在类型检查通过时反而报
 * 「Unused '@ts-expect-error' directive」，因此收紧一旦失效 `pnpm typecheck` 就会红。
 */
describe('defineNode 的回调入参按 type 收窄', () => {
  it('preview 只能看到该节点类型的字段', () => {
    defineNode({
      type: BlockEnum.LLM,
      order: 0,
      kind: 'base',
      meta: { title: '', description: '', color: '', group: 'default' },
      preview: (data) => {
        expectTypeOf(data).toEqualTypeOf<NodeByType[typeof BlockEnum.LLM]>()
        expectTypeOf(data.prompt_template).not.toBeNever()
        // @ts-expect-error cases 是 IfElse 的字段，不属于 LLM
        void data.cases
        // @ts-expect-error url 是 HttpRequest 的字段
        void data.url
        return { kind: 'none' }
      },
    })
  })

  it('defaults 只能返回该节点类型的字段', () => {
    const ok = defineNode({
      type: BlockEnum.HttpRequest,
      order: 0,
      kind: 'base',
      meta: { title: '', description: '', color: '', group: 'utilities' },
      defaults: () => ({ url: 'https://example.com', method: 'get' }),
    })
    expectTypeOf(ok).toEqualTypeOf<AnyNodeDefinition>()

    defineNode({
      type: BlockEnum.HttpRequest,
      order: 0,
      kind: 'base',
      meta: { title: '', description: '', color: '', group: 'utilities' },
      // @ts-expect-error code 是 Code 节点的字段
      defaults: () => ({ code: 'print(1)' }),
    })
  })

  it('validate 入参与 type 同源，且字段保留字面量类型', () => {
    defineNode({
      type: BlockEnum.Code,
      order: 0,
      kind: 'base',
      meta: { title: '', description: '', color: '', group: 'logic' },
      validate: (data) => {
        expectTypeOf(data.code).toEqualTypeOf<string | undefined>()
        expectTypeOf(data.code_language).toEqualTypeOf<'python3' | 'javascript' | undefined>()
        return []
      },
    })
  })

  /**
   * 说明「为什么必须走工厂」：直接用类型标注，K 被固定成 `BlockEnum`，回调入参退化为
   * 全节点联合，此时读任何单一节点的专属字段都不合法。
   */
  it('绕过工厂直接标注类型会丢失收窄', () => {
    const def: NodeDefinition<BlockEnum> = {
      type: BlockEnum.LLM,
      order: 0,
      kind: 'base',
      meta: { title: '', description: '', color: '', group: 'default' },
      preview: (data) => {
        expectTypeOf(data).toEqualTypeOf<NodeByType[BlockEnum]>()
        // @ts-expect-error K 退化为 BlockEnum，联合里并非每个成员都有 model
        void data.model
        return { kind: 'none' }
      },
    }
    expectTypeOf(def.type).toEqualTypeOf<BlockEnum>()
  })
})
