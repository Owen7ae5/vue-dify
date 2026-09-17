/**
 * Insert 选择器按五种 placement 分流。`on-pane` 的 commit 是 `startCandidate`
 *（幽灵预览），不是立刻 `place`——点空白选类型还要再点一次才入图。
 * `replace` 的白名单去掉容器，改 type 不能把普通节点变成循环 / 迭代。
 */
import {
  getAvailableNextBlocks,
  getAvailablePrevBlocks,
  getInsertableBlocks,
  getPaletteBlocks,
  isContainerType,
} from '@mg/worker-flow-core/domain/node-rules'
import type { InsertAt } from '@mg/worker-flow-core/domain/graph/types'
import type { AppMode, BlockGroup } from '@mg/worker-flow-core/types/workflow'
import {
  BLOCK_GROUP_ORDER,
  BLOCK_GROUP_TITLE,
  BlockEnum,
} from '@mg/worker-flow-core/types/workflow'

export type SelectorMode = InsertAt

export type SelectorQuery = {
  appMode: AppMode
  sourceType?: BlockEnum
  targetType?: BlockEnum
  sourceInside?: boolean
  targetInside?: boolean
}

export type SelectorCommit = {
  place: (at: InsertAt, type: BlockEnum) => void
  startCandidate: (type: BlockEnum) => void
}

type SelectorStrategy = {
  title: string
  pin: 'source' | 'target' | null
  allowed: (query: SelectorQuery) => BlockEnum[]
  commit: (type: BlockEnum, commit: SelectorCommit) => void
}

const nextFromSource = (query: SelectorQuery) =>
  query.sourceType
    ? getAvailableNextBlocks(query.sourceType, {
        insideContainer: query.sourceInside,
        mode: query.appMode,
      })
    : []

const SELECTOR_STRATEGIES: Record<SelectorMode, SelectorStrategy> = {
  after: {
    title: '添加节点',
    pin: 'source',
    allowed: nextFromSource,
    commit: (type, commit) => commit.place('after', type),
  },
  before: {
    title: '添加节点',
    pin: 'target',
    allowed: (query) =>
      query.targetType
        ? getAvailablePrevBlocks(query.targetType, {
            insideContainer: query.targetInside,
            mode: query.appMode,
          })
        : [],
    commit: (type, commit) => commit.place('before', type),
  },
  'on-edge': {
    title: '插入节点',
    pin: null,
    allowed: (query) =>
      query.sourceType && query.targetType
        ? getInsertableBlocks(query.sourceType, query.targetType, {
            insideContainer: query.sourceInside,
            mode: query.appMode,
          })
        : [],
    commit: (type, commit) => commit.place('on-edge', type),
  },
  'on-pane': {
    title: '添加节点',
    pin: null,
    allowed: (query) => getPaletteBlocks(query.appMode),
    commit: (type, commit) => commit.startCandidate(type),
  },
  replace: {
    title: '更改节点',
    pin: null,
    allowed: (query) =>
      getAvailableNextBlocks(BlockEnum.Start, { mode: query.appMode }).filter(
        (type) => !isContainerType(type),
      ),
    commit: (type, commit) => commit.place('replace', type),
  },
}

export function selectorTitle(mode: SelectorMode) {
  return SELECTOR_STRATEGIES[mode].title
}

export function selectorAllowed(mode: SelectorMode, query: SelectorQuery) {
  return SELECTOR_STRATEGIES[mode].allowed(query)
}

export function commitSelector(mode: SelectorMode, type: BlockEnum, commit: SelectorCommit) {
  SELECTOR_STRATEGIES[mode].commit(type, commit)
}

/** after 钉源、before 钉目标，用来钉节点上的「+」。on-edge / on-pane / replace 不钉。 */
export function selectorPinnedId(
  mode: SelectorMode,
  sourceId: string,
  targetId: string,
): string | null {
  const pin = SELECTOR_STRATEGIES[mode].pin
  if (pin === 'source') return sourceId || null
  if (pin === 'target') return targetId || null
  return null
}

export type PaletteMeta = {
  type: BlockEnum
  title: string
  description: string
  group: BlockGroup
}

export function filterPaletteMetas(
  metas: readonly PaletteMeta[],
  allowed: readonly BlockEnum[],
  query: string,
): PaletteMeta[] {
  const needle = query.trim().toLowerCase()
  return metas.filter((meta) => {
    if (!allowed.includes(meta.type)) return false
    if (!needle) return true
    return `${meta.title}${meta.description}${meta.type}`.toLowerCase().includes(needle)
  })
}

export function groupPaletteMetas(items: readonly PaletteMeta[]) {
  const buckets = new Map<BlockGroup, PaletteMeta[]>()
  for (const item of items) {
    const list = buckets.get(item.group) ?? []
    list.push(item)
    buckets.set(item.group, list)
  }
  return BLOCK_GROUP_ORDER.flatMap((group) => {
    const children = buckets.get(group)
    return children?.length ? [{ group, title: BLOCK_GROUP_TITLE[group], children }] : []
  })
}
