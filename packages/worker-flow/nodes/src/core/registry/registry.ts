import type {
  NextBlockContext,
  NodeKind,
  SourceHandle,
} from '@mg/worker-flow-core/domain/node-rules'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CommonNodeType, NodeByType, Var } from '@mg/worker-flow-core/types/workflow'
import type { AnyNodeDefinition, BlockMeta, NodeIssue, NodePreview } from './types'

const DEFAULT_HANDLE: readonly SourceHandle[] = [{ id: 'source', label: '' }]

function toMeta(def: AnyNodeDefinition): BlockMeta {
  return {
    type: def.type,
    title: def.meta.title,
    description: def.meta.description,
    group: def.meta.group,
    isStart: def.rules?.isStart,
    isSingleton: def.rules?.isSingleton,
    isEnd: def.rules?.isEnd,
  }
}

/**
 * 由一组节点定义构造注册表。
 *
 * 相对旧的 `registerNodes()`，两处关键差别：
 *
 * 1. **无模块级可变状态。** 旧实现把 7 个模块变量当注册表，且 `registerNodes` 用
 *    `if (pluginList.length) return` 静默早退，好处是模块副作用式注册能被重复
 *    import，代价是重复注册与漏注册都不报错，且测试之间共享同一份全局注册表，无法
 *    用 fixture 节点做隔离验证。工厂化之后测试可以造只含 1 个节点的注册表。
 * 2. **重复即抛错。** 重复 `type` 抛错是显然的；重复 `order` 也抛错，因为那会让
 *    palette 顺序退回依赖输入数组的位置（Array#sort 稳定，同权重按输入序），而
 *    `order` 的全部意义就是摆脱这种隐式依赖。
 */
export function createNodeRegistry(defs: readonly AnyNodeDefinition[]) {
  const byType = new Map<BlockEnum, AnyNodeDefinition>()
  const byOrder = new Map<number, BlockEnum>()

  for (const def of defs) {
    const existing = byType.get(def.type)
    if (existing) throw new Error(`节点定义重复：${def.type}`)
    const clash = byOrder.get(def.order)
    if (clash !== undefined) {
      throw new Error(`节点 order 重复：${def.type} 与 ${clash} 都是 ${def.order}`)
    }
    byType.set(def.type, def)
    byOrder.set(def.order, def.type)
  }

  const sorted = [...defs].sort((a, b) => a.order - b.order)
  const nextBlocks = sorted.filter((d) => d.rules?.nextable).map((d) => d.type)
  const innerBlocks = sorted.filter((d) => d.rules?.inner).map((d) => d.type)
  const paletteMetas = sorted.filter((d) => d.rules?.inPalette).map(toMeta)

  function get(type: BlockEnum) {
    return byType.get(type)
  }

  function kindOf(type: BlockEnum): NodeKind {
    // 没有定义（Unknown、枚举占位、未来字符串）与 DSL hasRegisteredType 同一条缝：unknown 壳，不回落 base。
    return byType.get(type)?.kind ?? 'unknown'
  }

  function defaultDataOf<K extends BlockEnum>(type: K): NodeByType[K] {
    const created = byType.get(type)?.create?.({ x: 0, y: 0 }, type)
    if (created) return created.data as NodeByType[K]
    return {
      title: '未知节点',
      desc: '',
      type: BlockEnum.Unknown,
      _unknownType: type === BlockEnum.Unknown ? '' : type,
      _raw: { type },
    } as unknown as NodeByType[K]
  }

  function sourceHandlesOf(data: CommonNodeType): SourceHandle[] {
    const def = byType.get(data.type)
    if (def?.sourceHandles) return def.sourceHandles(data)
    if (def?.rules?.noOutgoing) return []
    return [...DEFAULT_HANDLE]
  }

  function nextBlocksOf(type: BlockEnum, context: NextBlockContext = {}): BlockEnum[] {
    if (byType.get(type)?.rules?.noOutgoing) return []
    const mode = context.mode ?? AppMode.Workflow
    const pool = context.insideContainer ? innerBlocks : nextBlocks
    return pool.filter((item) => {
      const rules = byType.get(item)?.rules
      if (rules?.workflowOnly) return mode === AppMode.Workflow
      if (rules?.chatOnly) return mode === AppMode.AdvancedChat
      return true
    })
  }

  function prevBlocksOf(type: BlockEnum, context: NextBlockContext = {}): BlockEnum[] {
    const rules = byType.get(type)?.rules
    if (rules?.noIncoming) return []
    if (rules?.prevAs) return nextBlocksOf(rules.prevAs, context)
    return nextBlocksOf(BlockEnum.Start, context).filter((item) => {
      if (byType.get(item)?.rules?.isEnd) return false
      return nextBlocksOf(item, context).includes(type)
    })
  }

  return {
    get,
    has: (type: BlockEnum) => byType.has(type),
    list: () => sorted,
    kindOf,
    titleOf: (type: BlockEnum) => byType.get(type)?.meta.title,
    colorOf: (type: BlockEnum) => byType.get(type)?.meta.color,
    iconOf: (type: BlockEnum) => byType.get(type)?.meta.icon,
    /** 只有进 palette 的节点有 meta，锚点 / 注释不进选择器 */
    metaOf: (type: BlockEnum) => {
      const def = byType.get(type)
      return def?.rules?.inPalette ? toMeta(def) : undefined
    },
    paletteMetas: () => paletteMetas,
    panelLoaderOf: (type: BlockEnum) => byType.get(type)?.panel,
    bodyLoaderOf: (type: BlockEnum) => byType.get(type)?.body,
    formSchemaOf: (type: BlockEnum) => byType.get(type)?.formSchema,
    serializeOf: (data: CommonNodeType) => {
      const def = byType.get(data.type)
      return def?.serialize ? def.serialize(data) : data
    },
    deserializeOf: (data: CommonNodeType) => {
      const def = byType.get(data.type)
      return def?.deserialize ? def.deserialize(data) : data
    },
    migrateOf: (data: CommonNodeType, fromVersion: string) => {
      const def = byType.get(data.type)
      return def?.migrate ? def.migrate(data, fromVersion) : data
    },
    createOf: (type: BlockEnum, position: { x: number; y: number }, id: string) =>
      byType.get(type)?.create?.(position, id),
    isContainer: (type: BlockEnum) => kindOf(type) === 'container',
    isAnchor: (type: BlockEnum) => kindOf(type) === 'anchor',
    isNote: (type: BlockEnum) => kindOf(type) === 'note',
    isProtected: (type: BlockEnum) => Boolean(byType.get(type)?.rules?.protected),
    canBeSource: (type: BlockEnum) => !byType.get(type)?.rules?.noOutgoing,
    canBeTarget: (type: BlockEnum) => !byType.get(type)?.rules?.noIncoming,
    defaultDataOf,
    outputVarsOf: (data: CommonNodeType): Var[] => byType.get(data.type)?.outputVars?.(data) ?? [],
    sourceHandlesOf,
    previewOf: (data: CommonNodeType): NodePreview =>
      byType.get(data.type)?.preview?.(data) ?? { kind: 'none' },
    validateNode: (data: CommonNodeType): NodeIssue[] =>
      byType.get(data.type)?.validate?.(data) ?? [],
    nextBlocksOf,
    prevBlocksOf,
    insertableBlocksOf: (sourceType: BlockEnum, context: NextBlockContext = {}) =>
      nextBlocksOf(sourceType, context).filter((type) => !byType.get(type)?.rules?.isEnd),
    paletteBlocksOf: (mode: AppMode = AppMode.Workflow) =>
      sorted
        .filter((d) => d.rules?.inPalette)
        .filter((d) => {
          if (d.rules?.workflowOnly) return mode === AppMode.Workflow
          if (d.rules?.chatOnly) return mode === AppMode.AdvancedChat
          return true
        })
        .map((d) => d.type),
  }
}

export type NodeRegistry = ReturnType<typeof createNodeRegistry>
