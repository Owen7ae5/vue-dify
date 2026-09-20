import type {
  NodeKind,
  NodeRules,
  NextBlockContext,
  SourceHandle,
} from '@mg/worker-flow-core/domain/node-rules'
import type { NodeIssue } from '@mg/worker-flow-core/domain/validation/types'
import { AppMode, BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type {
  BlockGroup,
  CommonNodeType,
  NodeByType,
  Var,
} from '@mg/worker-flow-core/types/workflow'

type StubRuleFlags = {
  isStart?: boolean
  isEntry?: boolean
  isEnd?: boolean
  isSingleton?: boolean
  protected?: boolean
  inPalette?: boolean
  nextable?: boolean
  inner?: boolean
  noIncoming?: boolean
  noOutgoing?: boolean
  workflowOnly?: boolean
  chatOnly?: boolean
  prevAs?: BlockEnum
}

export type StubNodeDefinition = {
  type: BlockEnum
  order: number
  kind: NodeKind
  meta: {
    title: string
    description: string
    color: string
    group: BlockGroup
    icon?: string
  }
  rules?: StubRuleFlags
  defaults?: () => Record<string, unknown>
  outputVars?: (data: CommonNodeType) => Var[]
  sourceHandles?: (data: CommonNodeType) => SourceHandle[]
  validate?: (data: CommonNodeType) => NodeIssue[]
  panel?: () => Promise<{ default: unknown }>
  create?: (
    position: { x: number; y: number },
    id: string,
  ) => {
    id: string
    type: BlockEnum
    position: { x: number; y: number }
    data: Record<string, unknown>
  }
}

const DEFAULT_HANDLE: SourceHandle[] = [{ id: 'source', label: '' }]

export function stubNode(def: StubNodeDefinition): StubNodeDefinition {
  const create =
    def.create ??
    ((position, id) => ({
      id,
      type: def.type,
      position,
      data: { title: def.meta.title, desc: '', type: def.type, ...def.defaults?.() },
    }))
  return { ...def, create }
}

export function createStubNodeRules(defs: readonly StubNodeDefinition[]): NodeRules {
  const byType = new Map<BlockEnum, StubNodeDefinition>()
  const sorted = [...defs].sort((a, b) => a.order - b.order)

  for (const def of sorted) {
    if (byType.has(def.type)) throw new Error(`节点定义重复：${def.type}`)
    byType.set(def.type, def)
  }

  const nextBlocks = sorted.filter((d) => d.rules?.nextable).map((d) => d.type)
  const innerBlocks = sorted.filter((d) => d.rules?.inner).map((d) => d.type)

  function kindOf(type: BlockEnum): NodeKind {
    return byType.get(type)?.kind ?? 'unknown'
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
    getNodeKind: kindOf,
    isContainerType: (type) => kindOf(type) === 'container',
    isAnchorType: (type) => kindOf(type) === 'anchor',
    isProtectedType: (type) => Boolean(byType.get(type)?.rules?.protected),
    isStartType: (type) => Boolean(byType.get(type)?.rules?.isStart),
    isEndType: (type) => Boolean(byType.get(type)?.rules?.isEnd),
    isEntryType: (type) =>
      Boolean(byType.get(type)?.rules?.isEntry || byType.get(type)?.rules?.isStart),
    canBeConnectionSource: (type) => !byType.get(type)?.rules?.noOutgoing,
    canBeConnectionTarget: (type) => !byType.get(type)?.rules?.noIncoming,
    getDefaultNodeData: <K extends BlockEnum>(type: K): NodeByType[K] => {
      const def = byType.get(type)
      if (def) {
        const create =
          def.create ??
          ((position, id) => ({
            id,
            type: def.type,
            position,
            data: { title: def.meta.title, desc: '', type: def.type, ...def.defaults?.() },
          }))
        const created = create({ x: 0, y: 0 }, type)
        return created.data as unknown as NodeByType[K]
      }
      return {
        title: '未知节点',
        desc: '',
        type: BlockEnum.Unknown,
        _unknownType: type === BlockEnum.Unknown ? '' : type,
        _raw: { type },
      } as unknown as NodeByType[K]
    },
    getSourceHandles: (data) => {
      const def = byType.get(data.type)
      if (def?.sourceHandles) return def.sourceHandles(data)
      if (def?.rules?.noOutgoing) return []
      return [...DEFAULT_HANDLE]
    },
    getNodeOutputVars: (data) => byType.get(data.type)?.outputVars?.(data) ?? [],
    getAvailableNextBlocks: nextBlocksOf,
    getAvailablePrevBlocks: prevBlocksOf,
    getInsertableBlocks: (sourceType, _targetType, context) =>
      nextBlocksOf(sourceType, context).filter((t) => !byType.get(t)?.rules?.isEnd),
    getPaletteBlocks: (mode = AppMode.Workflow) =>
      sorted
        .filter((d) => d.rules?.inPalette)
        .filter((d) => {
          if (d.rules?.workflowOnly) return mode === AppMode.Workflow
          if (d.rules?.chatOnly) return mode === AppMode.AdvancedChat
          return true
        })
        .map((d) => d.type),
    validateNode: (data) => byType.get(data.type)?.validate?.(data) ?? [],
    hasRegisteredType: (type) => byType.has(type as BlockEnum),
  }
}

export const fixtureAlpha = stubNode({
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
  defaults: () => ({ code: 'print(1)', code_language: 'python3' }),
  outputVars: () => [{ variable: 'out', type: VarType.string }],
  panel: () => Promise.resolve(PANEL),
  validate: (data) =>
    (data as { code?: string }).code?.trim()
      ? []
      : [{ level: 'error', field: 'code', message: '请填写代码' }],
})

export const fixtureOmega = stubNode({
  type: BlockEnum.Answer,
  order: 10,
  kind: 'base',
  meta: { title: 'Omega', description: '最后一个', color: '#222222', group: 'default' },
  rules: { inPalette: true, nextable: true, chatOnly: true, noOutgoing: true, isEnd: true },
})

export const PANEL = { default: { name: 'FixturePanel' } }
