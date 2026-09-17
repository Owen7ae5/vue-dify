import { describe, expectTypeOf, it } from 'vitest'
// 全部用在类型位置（`typeof BlockEnum.LLM`），运行时无需这个绑定
import type { BlockEnum, NoteTheme } from '@mg/worker-flow-core/types/workflow'
import type {
  AnyNodePatch,
  IfElseCase,
  ListFieldKey,
  ListItemOf,
  ModelConfig,
  NodeByType,
  NodeDataPatch,
  Variable,
} from '@mg/worker-flow-core/types/workflow'

/**
 * 类型契约的可执行验收。
 *
 * 注意真正的门禁是 `pnpm typecheck` 而不是 `pnpm test`：`expectTypeOf` 与
 * `@ts-expect-error` 都在编译期生效，运行时被完全擦除，因此本文件在 vitest 里
 * 恒为绿。把它写成 test 文件只为让契约与被测类型放在一起、并在测试列表里留痕。
 *
 * 契约被打破时的表现：某个 `@ts-expect-error` 下面的代码变得合法，TS 报
 * 「Unused '@ts-expect-error' directive」，`pnpm typecheck` 失败。也就是说这些
 * 注释是在断言「这一行必须报错」，与用 `@ts-ignore` 掩盖错误性质相反。
 */

describe('NodeDataPatch<K> 的字段边界', () => {
  it('接受本节点类型的专属字段', () => {
    const patch: NodeDataPatch<typeof BlockEnum.LLM> = { model: {} as ModelConfig }
    expectTypeOf(patch.model).toEqualTypeOf<ModelConfig | undefined>()
  })

  it('拒绝其他节点类型的字段', () => {
    // @ts-expect-error cases 属于 IfElse 而非 LLM
    const patch: NodeDataPatch<typeof BlockEnum.LLM> = { cases: [] as IfElseCase[] }
    expectTypeOf(patch).not.toBeNever()
  })

  it('K 未收窄时塌缩为公共字段，从而逼调用方传 expect', () => {
    // keyof (A | B) 取键的交集，于是并集下只剩 NodeBase 的字段
    const common: NodeDataPatch<BlockEnum> = { title: 'x', desc: '' }
    expectTypeOf(common.title).toEqualTypeOf<string | undefined>()

    // @ts-expect-error 专属字段必须先把 K 收窄到 note，这正是 updateNodeData 的 expect 参数的作用
    const specific: NodeDataPatch<BlockEnum> = { theme: 'blue' }
    expectTypeOf(specific).not.toBeNever()
  })
})

describe('ListFieldKey<K> / ListItemOf<K, F>', () => {
  it('只列出本节点类型的数组字段', () => {
    expectTypeOf<ListFieldKey<typeof BlockEnum.IfElse>>().toEqualTypeOf<'cases'>()
    expectTypeOf<ListFieldKey<typeof BlockEnum.End>>().toEqualTypeOf<'outputs'>()
    expectTypeOf<ListFieldKey<typeof BlockEnum.Loop>>().toEqualTypeOf<
      'break_conditions' | 'loop_variables'
    >()
  })

  it('推导出正确的元素类型', () => {
    expectTypeOf<ListItemOf<typeof BlockEnum.IfElse, 'cases'>>().toEqualTypeOf<IfElseCase>()
    expectTypeOf<ListItemOf<typeof BlockEnum.End, 'outputs'>>().toEqualTypeOf<Variable>()
  })

  it('拒绝其他节点类型的列表字段', () => {
    // @ts-expect-error 收紧前 ListKey 从全字段并集推导，LLM 面板可以 list('cases') 而编译通过
    type Bad = ListItemOf<typeof BlockEnum.LLM, 'cases'>
    expectTypeOf<Bad>().not.toBeNumber()
  })

  it('排除 PromptItem[] | PromptItem 这类非纯数组字段', () => {
    // 含非数组成员的联合无法安全地做增删改，故 prompt_template 刻意不算列表字段
    // @ts-expect-error prompt_template 不在 ListFieldKey<LLM> 内
    type Bad = ListItemOf<typeof BlockEnum.LLM, 'prompt_template'>
    expectTypeOf<Bad>().not.toBeNumber()
  })
})

describe('AnyNodePatch', () => {
  it('是各节点 patch 的判别联合', () => {
    const note: AnyNodePatch = { theme: 'blue' }
    const llm: AnyNodePatch = { model: {} as ModelConfig }
    expectTypeOf(note).not.toBeNever()
    expectTypeOf(llm).not.toBeNever()
    // 联合上的多余属性检查不够严，具体 K 才禁止跨节点字段
    // @ts-expect-error cases 不属于 Note
    const mixed: NodeDataPatch<typeof BlockEnum.Note> = { theme: 'blue', cases: [] as IfElseCase[] }
    expectTypeOf(mixed).not.toBeNever()
  })
})

describe('NodeByType', () => {
  it('覆盖 BlockEnum 的每一个成员', () => {
    expectTypeOf<keyof NodeByType>().toEqualTypeOf<BlockEnum>()
  })
})

describe('NoteTheme', () => {
  it('只含手册六色', () => {
    expectTypeOf<NoteTheme>().toEqualTypeOf<
      'blue' | 'cyan' | 'green' | 'yellow' | 'pink' | 'violet'
    >()
  })
})
