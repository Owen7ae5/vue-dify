import type { NodeIssue } from '@mg/worker-flow-core/domain/validation/types'
import type { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CommonNodeType, NodeByType, Var } from '@mg/worker-flow-core/types/workflow'

export type NodeKind = 'base' | 'container' | 'anchor' | 'note' | 'unknown'

/**
 * 当前已知的容器节点。两种容器的内部锚点结构不同（Loop 有终点、Iteration 没有），
 * domain 必须点名而不能只认 `kind === 'container'`。新增第三种容器时，这里、
 * `createContainerBundle`、以及节点定义的 `kind: 'container'` 三处要一起改。
 */
export type ContainerBlock = typeof BlockEnum.Iteration | typeof BlockEnum.Loop

export type SourceHandle = {
  id: string
  label: string
}

export type NextBlockContext = {
  insideContainer?: boolean
  mode?: AppMode
}

export type NodeRules = {
  getNodeKind(type: BlockEnum): NodeKind
  isContainerType(type: BlockEnum): boolean
  isAnchorType(type: BlockEnum): boolean
  isProtectedType(type: BlockEnum): boolean
  isStartType(type: BlockEnum): boolean
  isEndType(type: BlockEnum): boolean
  isEntryType(type: BlockEnum): boolean
  canBeConnectionSource(type: BlockEnum): boolean
  canBeConnectionTarget(type: BlockEnum): boolean
  getDefaultNodeData(type: BlockEnum): CommonNodeType
  getSourceHandles(data: CommonNodeType): SourceHandle[]
  getNodeOutputVars(data: CommonNodeType): Var[]
  getAvailableNextBlocks(type: BlockEnum, context?: NextBlockContext): BlockEnum[]
  getAvailablePrevBlocks(type: BlockEnum, context?: NextBlockContext): BlockEnum[]
  getInsertableBlocks(
    sourceType: BlockEnum,
    targetType: BlockEnum,
    context?: NextBlockContext,
  ): BlockEnum[]
  getPaletteBlocks(mode?: AppMode): BlockEnum[]
  validateNode(data: CommonNodeType): NodeIssue[]
  /** DSL 里的 type 字符串是否有本地实现。未注册（含 `unknown` 自身）应降级为 unknown 壳。 */
  hasRegisteredType(type: string): boolean
}

let globalRules: NodeRules | null = null

export function bindNodeRules(next: NodeRules) {
  globalRules = next
}

function requireRules(rules?: NodeRules): NodeRules {
  const target = rules ?? globalRules
  if (!target) {
    throw new Error('Node rules are unbound. Import @/nodes or call bindNodeRules().')
  }
  return target
}

export function getNodeKind(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).getNodeKind(type)
}

/** 单击是否打开配置面板。note / unknown / anchor 只做 Click，不开侧栏。 */
export function opensConfigPanel(type: BlockEnum, rules?: NodeRules) {
  const kind = getNodeKind(type, rules)
  return kind === 'base' || kind === 'container'
}

export function isContainerType(type: BlockEnum, rules?: NodeRules): type is ContainerBlock {
  return requireRules(rules).isContainerType(type)
}

export function isAnchorType(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).isAnchorType(type)
}

export function isProtectedType(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).isProtectedType(type)
}

export function isStartType(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).isStartType(type)
}

export function isEndType(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).isEndType(type)
}

export function isEntryType(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).isEntryType(type)
}

export function canBeConnectionSource(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).canBeConnectionSource(type)
}

export function canBeConnectionTarget(type: BlockEnum, rules?: NodeRules) {
  return requireRules(rules).canBeConnectionTarget(type)
}

export function getDefaultNodeData<K extends BlockEnum>(type: K, rules?: NodeRules): NodeByType[K] {
  return requireRules(rules).getDefaultNodeData(type) as NodeByType[K]
}

export function getSourceHandles(data: CommonNodeType, rules?: NodeRules) {
  return requireRules(rules).getSourceHandles(data)
}

export function getNodeOutputVars(data: CommonNodeType, rules?: NodeRules) {
  return requireRules(rules).getNodeOutputVars(data)
}

export function getAvailableNextBlocks(
  type: BlockEnum,
  context?: NextBlockContext,
  rules?: NodeRules,
) {
  return requireRules(rules).getAvailableNextBlocks(type, context)
}

export function getAvailablePrevBlocks(
  type: BlockEnum,
  context?: NextBlockContext,
  rules?: NodeRules,
) {
  return requireRules(rules).getAvailablePrevBlocks(type, context)
}

export function getInsertableBlocks(
  sourceType: BlockEnum,
  targetType: BlockEnum,
  context?: NextBlockContext,
  rules?: NodeRules,
) {
  return requireRules(rules).getInsertableBlocks(sourceType, targetType, context)
}

export function getPaletteBlocks(mode?: AppMode, rules?: NodeRules) {
  return requireRules(rules).getPaletteBlocks(mode)
}

export function validateNodeData(data: CommonNodeType, rules?: NodeRules) {
  return requireRules(rules).validateNode(data)
}

export function hasRegisteredType(type: string, rules?: NodeRules) {
  return requireRules(rules).hasRegisteredType(type)
}
